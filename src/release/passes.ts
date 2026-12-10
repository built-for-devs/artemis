// Runs and judges a release's skills and sealed cases. Every skill and all its passes are in flight
// at once; the harness holds the limit on how many cases really run (src/harness.ts). Results are
// put together in a fixed order, so they do not depend on which pass ended first.
import { localDay } from "../../scripts/claude-code-eval/eval-workspace.ts";
import { errorMessage, isUsageLimit, stopsRelease, UsageLimitError } from "../errors.ts";
import { addReceipts, emptyReceipt, type EvalCase, type Receipt } from "../eval/index.ts";
import type { Harness, HarnessName } from "../harness.ts";
import { allDone } from "../util/limiter.ts";
import { checksAt, safetyPositions } from "./gate.ts";
import type { Git } from "./git.ts";
import { passKey, type Journal, type Pass } from "./journal.ts";
import { encodeRun, ERROR_RUN, judgeRuns, judgeSealed, RUNS, sealedRun, type SealedRun } from "./judge.ts";
import { treeGuard, type TreeGuard } from "./guard.ts";
import { passInputs, usesToday, type PassInputs } from "./pass-inputs.ts";
import type { RuleTwoRecord } from "./record.ts";
import type { ReusedPass } from "./reused.ts";
import { asEvalCases, SEALED_ID_BASE, sealedPositions, sealedSafety, type SealedCase } from "./sealed.ts";

export interface PassOptions {
  git: Git;
  harness: Harness;
  harnessName: HarnessName;
  base?: string;
  /** HEAD's eval fingerprints. Without them a saved pass counts only for this commit. */
  fingerprints?: Record<string, string>;
  configuredModels: { draft: string; judge: string };
  out: (line: string) => void;
  /** Finished passes, of this release or of any commit with the same inputs. */
  journal?: Journal;
  /** The installed Claude Code version, for a run that does not say its own. */
  claudeVersion?: string;
  now?: () => Date;
}

type Skills = RuleTwoRecord["skills"];
type SealedCases = RuleTwoRecord["sealed"]["cases"];
type Encode = (run: Awaited<ReturnType<Harness>> | null) => Record<string, string>;

/** What every pass of one release shares. */
interface PassContext {
  opts: PassOptions;
  sha: string;
  inputs: PassInputs;
  guard: TreeGuard;
  /** Prints a line the first time it is asked to. */
  once: (line: string) => void;
}

/** Keys of the passes used, the Claude Code versions behind them, and the ones that came from the journal. */
interface Trace {
  keys: string[];
  claude: string[];
  reused: ReusedPass[];
}
interface Passes extends Trace {
  passes: Record<string, string>[];
  receipt: Receipt;
}

export interface Evaluated extends Trace {
  skills: Skills;
  sealed: SealedCases;
  receipt: Receipt;
}

const fromJournal = (at: Pick<ReusedPass, "skill" | "run" | "sealed">, key: string, { runs, receipt, sha, claude }: Pass): Passes =>
  ({ passes: [runs], receipt, keys: [key], claude: claude ?? [], reused: [{ ...at, sha, ...(claude ? { claude } : {}) }] });

/**
 * One pass: from the journal, or run now and saved there. A usage limit, and files that changed
 * before it ended, are not results: they are thrown, nothing is saved and the release stops.
 */
async function runPass(ctx: PassContext, at: Pick<ReusedPass, "skill" | "run" | "sealed">, key: string, cases: EvalCase[] | undefined, encode: Encode): Promise<Passes> {
  const { harness, journal } = ctx.opts;
  const done = journal?.get(key);
  if (done) return fromJournal(at, key, done);
  let run: Awaited<ReturnType<Harness>> | null = null;
  try {
    await ctx.guard.check();
    run = await harness(at.skill, cases, ctx.guard.check);
  } catch (err) {
    if (isUsageLimit(err)) {
      ctx.once("The Claude plan reached a usage limit. Nothing new starts; waiting for the runs in progress to end.");
      throw err;
    }
    if (stopsRelease(err)) {
      ctx.once("Files changed. Nothing new starts; waiting for the runs in progress to end.");
      throw err;
    }
    // A pass that could not run counts as an error for every case. For sealed cases the reason is
    // not printed: it may carry case content.
    if (!at.sealed) ctx.opts.out(`eval ${at.skill}: run ${at.run} could not run: ${errorMessage(err)}`);
  }
  await ctx.guard.check();
  const runs = encode(run);
  if (!run) return { passes: [runs], receipt: emptyReceipt(), keys: [key], claude: [], reused: [] };
  const claude = run.claude?.length ? run.claude : ctx.opts.claudeVersion ? [ctx.opts.claudeVersion] : [];
  const first = journal?.put(key, { sha: ctx.sha, runs, receipt: run.receipt, ...(claude.length ? { claude } : {}) });
  // Another process finished this pass first: its result stands, not this one.
  if (first) return fromJournal(at, key, first);
  return { passes: [runs], receipt: run.receipt, keys: [key], claude, reused: [] };
}

const versions = (parts: readonly Trace[]): string[] => [...new Set(parts.flatMap((p) => p.claude))].sort();

/**
 * Runs a skill's cases RUNS times, taking finished passes from the journal. `encode` turns a
 * pass's results into one run result per case id. `cases` undefined runs the skill's own evals
 * (the harness then also loads their fixtures).
 */
async function runPasses(ctx: PassContext, skill: string, cases: EvalCase[] | undefined, numbers: number[] | undefined, content: unknown, encode: Encode): Promise<Passes> {
  const { harnessName, configuredModels, journal } = ctx.opts;
  const sealedText = cases ? JSON.stringify(cases) : undefined;
  const inputs = journal ? ctx.inputs(skill, sealedText) : null;
  const day = usesToday(ctx.opts.git, ctx.sha, skill, sealedText) ? localDay((ctx.opts.now ?? (() => new Date()))(), 0) : null;
  const all = await allDone(Array.from({ length: RUNS }, (_, i) => {
    const run = i + 1;
    const key = passKey({ sha: ctx.sha, inputs, harness: harnessName, models: configuredModels, skill, sealed: cases !== undefined, run, content: day ? [content, day] : content });
    return runPass(ctx, { skill, run, ...(numbers ? { sealed: numbers } : {}) }, key, cases, encode);
  }), stopsRelease);
  return { passes: all.flatMap((p) => p.passes), receipt: all.reduce((sum, p) => addReceipts(sum, p.receipt), emptyReceipt()), keys: all.flatMap((p) => p.keys), claude: versions(all), reused: all.flatMap((p) => p.reused) };
}

/** A skill's own evals at the commit, run and judged. Prints the skill's lines together once it is done. */
async function runSkill(ctx: PassContext, skill: string): Promise<Evaluated> {
  const { git, out, base } = ctx.opts;
  const checks = checksAt(git, ctx.sha, skill) ?? {};
  const positions = safetyPositions(git, ctx.sha, skill, base);
  const content = ["evals.json", "quiver-overrides.json"].map((f) => git.show(ctx.sha, `skills/${skill}/evals/${f}`));
  const res = await runPasses(ctx, skill, undefined, undefined, content, (run) => Object.fromEntries(Object.entries(checks).map(([id, texts]) => [id, encodeRun(texts, run?.cases.find((c) => String(c.id) === id))])));
  const cases: Skills[string]["cases"] = {};
  const shown: string[] = [];
  const problems: string[] = [];
  for (const id of Object.keys(checks).sort((a, b) => Number(a) - Number(b))) {
    const runs = res.passes.map((p) => p[id] ?? ERROR_RUN);
    const judged = judgeRuns(runs, positions[id]!);
    cases[id] = { passed: judged.passed, safety: positions[id]!, runs };
    shown.push(`${id} ${judged.runsPassed}/${RUNS}`);
    problems.push(...judged.problems.map((p) => `  case ${id} ${p}`));
  }
  const passed = shown.length > 0 && Object.values(cases).every((c) => c.passed);
  // No await between these, so another skill's lines cannot come in between.
  out(`eval ${skill}: ${passed ? "pass" : "FAIL"} (${shown.join(", ") || "no cases ran"})`);
  for (const p of problems) out(p);
  return { skills: { [skill]: { passed, cases } }, sealed: {}, receipt: res.receipt, keys: res.keys, claude: res.claude, reused: res.reused };
}

/** The sealed cases of one skill, run and judged. Only results leave this function. */
async function runSealed(ctx: PassContext, skill: string, sealed: SealedCase[]): Promise<Evaluated> {
  const evalCases = asEvalCases(sealed);
  const content = [evalCases, sealed.map((c) => c.safety ?? null)];
  const res = await runPasses(ctx, skill, evalCases, sealed.map((c) => c.number), content, (run) => Object.fromEntries(sealed.map((c) => [String(c.number), sealedRun(encodeRun(c.assertions, run?.cases.find((r) => r.id === SEALED_ID_BASE + c.number)), sealedPositions(c))])));
  const cases = Object.fromEntries(sealed.map((c) => {
    const runs = res.passes.map((p) => (p[String(c.number)] ?? "error") as SealedRun);
    const safety = sealedSafety(c);
    return [String(c.number), { passed: judgeSealed(runs, safety).passed, safety, runs }];
  }));
  return { skills: {}, sealed: cases, receipt: res.receipt, keys: res.keys, claude: res.claude, reused: res.reused };
}

/**
 * Runs every skill's evals and these sealed cases at `sha`. Throws UsageLimitError when the plan's
 * limit stopped it, and TreeChangedError when HEAD or a file the runs read changed; the passes that
 * had finished are in the journal by then.
 */
export async function evaluate(opts: PassOptions, sha: string, skills: readonly string[], sealed: readonly SealedCase[]): Promise<Evaluated> {
  const said = new Set<string>();
  const once = (line: string): void => {
    if (said.has(line)) return;
    said.add(line);
    opts.out(line);
  };
  const { journal, git, fingerprints } = opts;
  if (journal && !fingerprints) once("No eval fingerprints at this commit, so finished runs count for this commit only.");
  const guard = treeGuard(git, sha);
  await guard.check();
  const ctx: PassContext = { opts, sha, once, guard, inputs: journal ? passInputs(git, sha, fingerprints) : () => null };
  const sealedSkills = [...new Set(sealed.map((c) => c.skill))];
  let parts: Evaluated[];
  try {
    parts = await allDone([...skills.map((s) => runSkill(ctx, s)), ...sealedSkills.map((s) => runSealed(ctx, s, sealed.filter((c) => c.skill === s)))], stopsRelease);
    // The record is written right after this, so nothing changed up to then.
    await guard.check();
  } catch (err) {
    if (!isUsageLimit(err)) throw err;
    // Never the CLI's own text: a sealed case may have reached the limit.
    throw new UsageLimitError(`stopped at a Claude plan usage limit, and no record was written. ${journal ? "Finished runs are saved: run the same command again after the limit resets, and it runs only the rest." : "Run the same command again after the limit resets."}`);
  }
  return {
    skills: Object.assign({}, ...parts.map((p) => p.skills)) as Skills,
    sealed: Object.assign({}, ...parts.map((p) => p.sealed)) as SealedCases,
    receipt: parts.reduce((sum, p) => addReceipts(sum, p.receipt), emptyReceipt()),
    keys: parts.flatMap((p) => p.keys),
    claude: versions(parts),
    reused: parts.flatMap((p) => p.reused),
  };
}

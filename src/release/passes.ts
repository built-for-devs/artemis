// Runs and judges a release's skills and sealed cases. Every skill and all its passes are in flight
// at once; the harness holds the limit on how many cases really run (src/harness.ts). Results are
// put together in a fixed order, so they do not depend on which pass ended first.
import { UsageLimitError, isUsageLimit } from "../errors.ts";
import { addReceipts, emptyReceipt, type EvalCase, type Receipt } from "../eval/index.ts";
import type { Harness, HarnessName } from "../harness.ts";
import { allDone } from "../util/limiter.ts";
import { checksAt, safetyPositions } from "./gate.ts";
import type { Git } from "./git.ts";
import { passKey, type Journal } from "./journal.ts";
import { encodeRun, ERROR_RUN, judgeRuns, judgeSealed, RUNS, sealedRun, type SealedRun } from "./judge.ts";
import { passInputs, treeMatches, type PassInputs } from "./pass-inputs.ts";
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
}

type Skills = RuleTwoRecord["skills"];
type SealedCases = RuleTwoRecord["sealed"]["cases"];
type Encode = (run: Awaited<ReturnType<Harness>> | null) => Record<string, string>;

/** What every pass of one release shares. */
interface PassContext {
  opts: PassOptions;
  sha: string;
  inputs: PassInputs;
  /** Prints a line the first time it is asked to. */
  once: (line: string) => void;
}

/** Keys of the passes used, and the ones that came from the journal. */
interface Trace {
  keys: string[];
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

/** One pass: from the journal, or run now and saved there. A usage limit is not a result, so it is thrown and nothing is saved. */
async function runPass(ctx: PassContext, at: Pick<ReusedPass, "skill" | "run" | "sealed">, key: string, cases: EvalCase[] | undefined, encode: Encode): Promise<Passes> {
  const { harness, journal, git } = ctx.opts;
  const done = journal?.get(key);
  if (done) return { passes: [done.runs], receipt: done.receipt, keys: [key], reused: [{ ...at, sha: done.sha }] };
  let run: Awaited<ReturnType<Harness>> | null = null;
  try {
    run = await harness(at.skill, cases);
  } catch (err) {
    if (isUsageLimit(err)) {
      ctx.once("The Claude plan reached a usage limit. Nothing new starts; waiting for the runs in progress to end.");
      throw err;
    }
    // A pass that could not run counts as an error for every case; the reason is not printed
    // because for sealed cases it may carry case content.
  }
  const runs = encode(run);
  if (!run) return { passes: [runs], receipt: emptyReceipt(), keys: [key], reused: [] };
  if (journal) {
    if (treeMatches(git, ctx.sha)) journal.put(key, { sha: ctx.sha, runs, receipt: run.receipt });
    else ctx.once("Files changed while the release was running, so runs that end from now on are not saved for reuse.");
  }
  return { passes: [runs], receipt: run.receipt, keys: [key], reused: [] };
}

/**
 * Runs a skill's cases RUNS times, taking finished passes from the journal. `encode` turns a
 * pass's results into one run result per case id. `cases` undefined runs the skill's own evals
 * (the harness then also loads their fixtures).
 */
async function runPasses(ctx: PassContext, skill: string, cases: EvalCase[] | undefined, numbers: number[] | undefined, content: unknown, encode: Encode): Promise<Passes> {
  const { harnessName, configuredModels, journal } = ctx.opts;
  const inputs = journal ? ctx.inputs(skill, cases ? JSON.stringify(cases) : "") : null;
  const all = await allDone(Array.from({ length: RUNS }, (_, i) => {
    const run = i + 1;
    const key = passKey({ sha: ctx.sha, inputs, harness: harnessName, models: configuredModels, skill, sealed: cases !== undefined, run, content });
    return runPass(ctx, { skill, run, ...(numbers ? { sealed: numbers } : {}) }, key, cases, encode);
  }), isUsageLimit);
  return { passes: all.flatMap((p) => p.passes), receipt: all.reduce((sum, p) => addReceipts(sum, p.receipt), emptyReceipt()), keys: all.flatMap((p) => p.keys), reused: all.flatMap((p) => p.reused) };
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
  return { skills: { [skill]: { passed, cases } }, sealed: {}, receipt: res.receipt, keys: res.keys, reused: res.reused };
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
  return { skills: {}, sealed: cases, receipt: res.receipt, keys: res.keys, reused: res.reused };
}

/**
 * Runs every skill's evals and these sealed cases at `sha`. Throws UsageLimitError when the plan's
 * limit stopped it; the passes that had finished are in the journal by then.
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
  const ctx: PassContext = { opts, sha, once, inputs: journal ? passInputs(git, sha, fingerprints) : () => null };
  const sealedSkills = [...new Set(sealed.map((c) => c.skill))];
  let parts: Evaluated[];
  try {
    parts = await allDone([...skills.map((s) => runSkill(ctx, s)), ...sealedSkills.map((s) => runSealed(ctx, s, sealed.filter((c) => c.skill === s)))], isUsageLimit);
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
    reused: parts.flatMap((p) => p.reused),
  };
}

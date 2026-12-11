// Runs and judges a release's skills and sealed cases. Every skill and all its passes are in flight
// at once; the harness holds the limit on how many cases really run (src/harness.ts). Results are
// put together in a fixed order, so they do not depend on which pass ended first.
import { isDeepStrictEqual } from "node:util";
import { localDay } from "../../scripts/claude-code-eval/eval-workspace.ts";
import { errorMessage, isUsageLimit, stopsRelease, UnfinishedError, UsageLimitError } from "../errors.ts";
import { addReceipts, emptyReceipt, type CaseResult, type EvalCase, type Receipt } from "../eval/index.ts";
import type { Harness, HarnessCase, HarnessName } from "../harness.ts";
import { allDone } from "../util/limiter.ts";
import { checksAt, safetyPositions } from "./gate.ts";
import type { Git } from "./git.ts";
import { memoryJournal, passKey, type Journal } from "./journal.ts";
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
  /** The commit the plan was made for and shown. A release of any other is refused. */
  head?: string;
  /** --runs-only: a case that did not finish does not stop the others. */
  keepGoing?: boolean;
}

type Skills = RuleTwoRecord["skills"];
type SealedCases = RuleTwoRecord["sealed"]["cases"];
/** A case's id in the record and its run result; null for a case the record does not hold. */
type Encode = (c: CaseResult) => [id: string, run: string] | null;

/** What every pass of one release shares. */
interface PassContext {
  opts: PassOptions;
  sha: string;
  inputs: PassInputs;
  guard: TreeGuard;
  /** Stands in for the journal when there is none. */
  memory: Journal;
  unfinished: Set<string>;
  /** Set by the first error that stops the release; nothing starts after it. */
  stopped: { by?: Error };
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
  /** Per run, case id to run result. A case that did not finish is missing. */
  passes: Record<string, string>[];
  receipt: Receipt;
}

export interface Evaluated extends Trace {
  skills: Skills;
  sealed: SealedCases;
  receipt: Receipt;
  /** Cases without a result, as "brief eval 3 run 2" or "sealed 4 run 1". Their skills are not in `skills`. */
  unfinished: string[];
}

type At = Pick<ReusedPass, "skill" | "run" | "sealed">;

/** What one pass runs: the harness's id of each case the record needs, by its id there. */
interface PassPlan {
  key: string;
  cases: EvalCase[] | undefined;
  ids: Record<string, number>;
  encode: Encode;
}

/** Notes cases that have no result. Outside --runs-only that ends the release: no record can be written. */
function markUnfinished(ctx: PassContext, at: At, ids: readonly string[], why: string): void {
  for (const id of ids) noteUnfinished(ctx, at, id, why);
  if (ids.length === 0 || ctx.opts.keepGoing) return;
  ctx.stopped.by ??= new UnfinishedError("a case did not finish");
  throw ctx.stopped.by;
}

function noteUnfinished(ctx: PassContext, at: At, id: string, why: string): void {
  const name = at.sealed ? `sealed ${id} run ${at.run}` : `${at.skill} eval ${id} run ${at.run}`;
  if (ctx.unfinished.has(name)) return;
  ctx.unfinished.add(name);
  // For a sealed case the reason is not printed: it may carry case content.
  ctx.opts.out(`${name} did not finish${at.sealed ? "" : `: ${why}`}`);
}

/** Prints each failed check of a case with the grader's reason: the journal keeps only pass or fail. */
function printFailures(ctx: PassContext, at: At, cases: readonly HarnessCase[]): void {
  // For a sealed case nothing is printed: a check and its reason are case content.
  if (at.sealed) return;
  for (const c of cases) {
    const name = `${at.skill} eval ${c.id} run ${at.run}`;
    if (c.error) ctx.opts.out(`${name} ended with an error: ${c.error}`);
    c.results.forEach((r, i) => {
      if (!r.pass) ctx.opts.out(`${name} failed check ${i + 1} "${r.assertion}": ${r.reason}`);
    });
  }
}

/** Runs the cases of a pass that have no result yet, and saves each one as it finishes. */
async function runMissing(ctx: PassContext, at: At, plan: PassPlan, missing: string[], journal: Journal): Promise<void> {
  const { harness, claudeVersion } = ctx.opts;
  const handled = new Set<number>();
  const save = (cases: readonly HarnessCase[], receipt: Receipt, versions: readonly string[]): void => {
    const runs = Object.fromEntries(cases.flatMap((c) => [plan.encode(c) ?? []].filter((e) => e.length)));
    const claude = versions.length ? [...versions] : claudeVersion ? [claudeVersion] : [];
    if (Object.keys(runs).length) journal.put(plan.key, { sha: ctx.sha, runs, receipt, ...(claude.length ? { claude } : {}) });
    printFailures(ctx, at, cases);
  };
  const unfinished = (c: HarnessCase): void => markUnfinished(ctx, at, missing.filter((id) => plan.ids[id] === c.id), c.unfinished!);
  const before = async (): Promise<void> => {
    if (ctx.stopped.by) throw ctx.stopped.by;
    await ctx.guard.check();
  };
  await before();
  const run = await harness(at.skill, plan.cases, {
    only: new Set(missing.map((id) => plan.ids[id]!)),
    before,
    done: async (c) => {
      handled.add(c.id);
      if (c.unfinished) return unfinished(c);
      // Only a result of the commit's files may be saved, so the check comes after the case.
      await ctx.guard.check();
      save([c], c.receipt ?? emptyReceipt(), c.claude ? [c.claude] : []);
    },
  });
  // A harness that does not tell of each case gives them all here.
  const rest = run.cases.filter((c) => !handled.has(c.id));
  if (rest.length === 0) return;
  await ctx.guard.check();
  save(rest.filter((c) => !c.unfinished), run.receipt, run.claude ?? []);
  for (const c of rest.filter((r) => r.unfinished)) unfinished(c);
}

/**
 * One pass: its saved cases from the journal, and the rest run now. What is not a result is never
 * saved: a usage limit, files that changed, and a case the API or the process kept from finishing.
 */
async function runPass(ctx: PassContext, at: At, plan: PassPlan): Promise<Passes> {
  const journal = ctx.opts.journal ?? ctx.memory;
  const earlier = journal.get(plan.key);
  const missing = (): string[] => Object.keys(plan.ids).filter((id) => !journal.get(plan.key).some((s) => id in s.runs));
  const mine = new Set<string>(missing());
  if (mine.size) {
    let why = "it gave no result";
    try {
      await runMissing(ctx, at, plan, [...mine], journal);
    } catch (err) {
      if (isUsageLimit(err)) ctx.once("The Claude plan reached a usage limit. Nothing new starts; waiting for the runs in progress to end.");
      else if (err instanceof UnfinishedError) ctx.once("Nothing new starts; waiting for the runs in progress to end.");
      else if (stopsRelease(err)) ctx.once("Files changed. Nothing new starts; waiting for the runs in progress to end.");
      if (stopsRelease(err)) {
        ctx.stopped.by ??= err as Error;
        throw err;
      }
      why = errorMessage(err);
    }
    markUnfinished(ctx, at, missing(), why);
  }
  const saved = journal.get(plan.key);
  const before = saved.filter((s) => earlier.some((e) => isDeepStrictEqual(e, s)) || s.sha !== ctx.sha);
  return {
    passes: [Object.assign({}, ...saved.map((s) => s.runs)) as Record<string, string>],
    receipt: saved.reduce((sum, s) => addReceipts(sum, s.receipt), emptyReceipt()),
    keys: [plan.key],
    claude: [...new Set(saved.flatMap((s) => s.claude ?? []))].sort(),
    reused: [...new Set(before.map((s) => s.sha))].map((sha) => {
      const claude = [...new Set(before.filter((s) => s.sha === sha).flatMap((s) => s.claude ?? []))].sort();
      return { ...at, sha, ...(claude.length ? { claude } : {}) };
    }),
  };
}

const versions = (parts: readonly Trace[]): string[] => [...new Set(parts.flatMap((p) => p.claude))].sort();

/**
 * Runs a skill's cases RUNS times, taking finished cases from the journal. `ids` are the record's
 * cases with the harness's id of each. `cases` undefined runs the skill's own evals (the harness
 * then also loads their fixtures).
 */
async function runPasses(ctx: PassContext, skill: string, cases: EvalCase[] | undefined, ids: Record<string, number>, content: unknown, encode: Encode): Promise<Passes> {
  const { harnessName, configuredModels, journal } = ctx.opts;
  const sealedText = cases ? JSON.stringify(cases) : undefined;
  const inputs = journal ? ctx.inputs(skill, sealedText) : null;
  const day = usesToday(ctx.opts.git, ctx.sha, skill, sealedText) ? localDay((ctx.opts.now ?? (() => new Date()))(), 0) : null;
  const all = await allDone(Array.from({ length: RUNS }, (_, i) => {
    const run = i + 1;
    const key = passKey({ sha: ctx.sha, inputs, harness: harnessName, models: configuredModels, skill, sealed: cases !== undefined, run, content: day ? [content, day] : content });
    return runPass(ctx, { skill, run, ...(cases ? { sealed: Object.keys(ids).map(Number) } : {}) }, { key, cases, ids, encode });
  }), stopsRelease);
  return { passes: all.flatMap((p) => p.passes), receipt: all.reduce((sum, p) => addReceipts(sum, p.receipt), emptyReceipt()), keys: all.flatMap((p) => p.keys), claude: versions(all), reused: all.flatMap((p) => p.reused) };
}

/** A skill's own evals at the commit, run and judged. Prints the skill's lines together once it is done. */
async function runSkill(ctx: PassContext, skill: string): Promise<Evaluated> {
  const { git, out, base } = ctx.opts;
  const checks = checksAt(git, ctx.sha, skill) ?? {};
  const positions = safetyPositions(git, ctx.sha, skill, base);
  const content = ["evals.json", "quiver-overrides.json"].map((f) => git.show(ctx.sha, `skills/${skill}/evals/${f}`));
  const res = await runPasses(ctx, skill, undefined, Object.fromEntries(Object.keys(checks).map((id) => [id, Number(id)])), content, (c) => {
    const texts = checks[String(c.id)];
    return texts ? [String(c.id), encodeRun(texts, c)] : null;
  });
  const trace = { receipt: res.receipt, keys: res.keys, claude: res.claude, reused: res.reused, unfinished: [] };
  if (res.passes.some((p) => Object.keys(checks).some((id) => !(id in p)))) {
    out(`eval ${skill}: not finished`);
    return { skills: {}, sealed: {}, ...trace };
  }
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
  return { skills: { [skill]: { passed, cases } }, sealed: {}, ...trace };
}

/** The sealed cases of one skill, run and judged. Only results leave this function. */
async function runSealed(ctx: PassContext, skill: string, sealed: SealedCase[]): Promise<Evaluated> {
  const evalCases = asEvalCases(sealed);
  const content = [evalCases, sealed.map((c) => c.safety ?? null)];
  const res = await runPasses(ctx, skill, evalCases, Object.fromEntries(sealed.map((c) => [String(c.number), SEALED_ID_BASE + c.number])), content, (r) => {
    const c = sealed.find((s) => SEALED_ID_BASE + s.number === r.id);
    return c ? [String(c.number), sealedRun(encodeRun(c.assertions, r), sealedPositions(c))] : null;
  });
  const finished = sealed.filter((c) => res.passes.every((p) => String(c.number) in p));
  const cases = Object.fromEntries(finished.map((c) => {
    const runs = res.passes.map((p) => (p[String(c.number)] ?? "error") as SealedRun);
    const safety = sealedSafety(c);
    return [String(c.number), { passed: judgeSealed(runs, safety).passed, safety, runs }];
  }));
  return { skills: {}, sealed: cases, receipt: res.receipt, keys: res.keys, claude: res.claude, reused: res.reused, unfinished: [] };
}

/** What to say about cases without a result. */
export const unfinishedLine = (names: readonly string[], saved: boolean): string =>
  `${names.length} case run${names.length === 1 ? "" : "s"} did not finish because the API or the process failed, not the skill: ${names.join(", ")}. Nothing was saved for ${names.length === 1 ? "it" : "them"}, and no record was written. Run the same command again${saved ? ": it runs only what is missing" : ""}.`;

/**
 * Runs every skill's evals and these sealed cases at `sha`. Throws UsageLimitError when the plan's
 * limit stopped it, UnfinishedError when a case has no result (except with keepGoing, which lists
 * them), and TreeChangedError when HEAD or a file the runs read changed; the cases that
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
  const ctx: PassContext = { opts, sha, once, guard, memory: memoryJournal(), unfinished: new Set(), stopped: {}, inputs: journal ? passInputs(git, sha, fingerprints) : () => null };
  const sealedSkills = [...new Set(sealed.map((c) => c.skill))];
  let parts: Evaluated[];
  try {
    parts = await allDone([...skills.map((s) => runSkill(ctx, s)), ...sealedSkills.map((s) => runSealed(ctx, s, sealed.filter((c) => c.skill === s)))], stopsRelease);
    // The record is written right after this, so nothing changed up to then.
    await guard.check();
  } catch (err) {
    if (err instanceof UnfinishedError) throw new UnfinishedError(unfinishedLine([...ctx.unfinished].sort(), Boolean(journal)));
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
    unfinished: [...ctx.unfinished].sort(),
  };
}

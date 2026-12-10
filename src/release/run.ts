// `artemis release`: on a clean tree, runs the chosen skills' evals and the chosen sealed cases
// three times each, then writes releases/<sha>.json for the exact commit, with every run in it. A
// full release runs every skill and every sealed case; a changed-only release runs the skills rule
// 2 picks (select.ts) and the sealed cases picked for them. judge.ts decides pass and fail.
// Sealed cases print one line each: number and runs passed.
import { ConfigError } from "../errors.ts";
import { addReceipts, emptyReceipt, type EvalCase, type Receipt } from "../eval/index.ts";
import type { Harness, HarnessName } from "../harness.ts";
import { EVALUATED, type Git } from "./git.ts";
import { checksAt, GATE_FILE, gateAt, safetyPositions } from "./gate.ts";
import { passKey, type Journal, type Pass } from "./journal.ts";
import { encodeRun, ERROR_RUN, judgeRuns, judgeSealed, RUNS, sealedRun, type SealedRun } from "./judge.ts";
import { assertReplaceable, writeRecord, type RuleTwoRecord } from "./record.ts";
import { skillTrees, upstreamOf } from "./scope.ts";
import { asEvalCases, MIN_SEALED_SAMPLE, SEALED_ID_BASE, sealedLine, sealedManifest, sealedPositions, sealedSafety, type SealedCase } from "./sealed.ts";

/** What a changed-only record says about its scope (select.ts works it out). */
export interface ChangedScope {
  changed_skills: string[];
  sample_skills: string[];
  shared_changes: string[];
  carried_over: string[];
  never_tested: string[];
}

export interface ReleaseOptions {
  git: Git;
  harness: Harness;
  harnessName: HarnessName;
  /** Skills to run; `scope` says whether that is the whole catalog, the changed skills, or a narrowed list. */
  skills: string[];
  scope: "all" | "changed" | string[];
  /** The approved commit a changed-only release compares with. */
  base?: string;
  /** Changed-only: which of `skills` changed and which are the sample, and what stays untested. */
  changedScope?: ChangedScope;
  /** The whole sealed set; `sealedRun` picks the numbers to run (default: all). */
  sealed: SealedCase[];
  sealedRun?: number[];
  /** Size of the sealed sample, recorded on a changed-only release. */
  sealedSample?: number;
  /** HEAD's eval fingerprints, recorded when taken, and the probe that took them. */
  fingerprints?: Record<string, string>;
  probe?: { version: number; sha256: string; commit: string };
  /** The draft and judge models of the merged config; every record names them. */
  configuredModels: { draft: string; judge: string };
  k: number;
  recordsDir: string;
  out: (line: string) => void;
  now?: () => Date;
  /** Finished passes of an earlier, stopped run of this same release. A run narrowed with --skills neither reads, adds to nor clears it. */
  journal?: Journal;
  /** Replace a full, changed-only or approved record for the same commit. */
  force?: boolean;
}

/** What every pass of one release shares. */
interface PassContext {
  opts: ReleaseOptions;
  sha: string;
}

/**
 * Runs a skill's cases RUNS times, taking finished passes from the journal. `encode` turns a
 * pass's results into one run result per case id. `cases` undefined runs the skill's own evals
 * (the harness then also loads their fixtures).
 */
async function runPasses(ctx: PassContext, skill: string, cases: EvalCase[] | undefined, content: unknown, encode: (run: Awaited<ReturnType<Harness>> | null) => Record<string, string>): Promise<{ passes: Record<string, string>[]; receipt: Receipt; resumed: number }> {
  const { harness, harnessName, configuredModels, journal } = ctx.opts;
  const passes: Record<string, string>[] = [];
  let receipt = emptyReceipt();
  let resumed = 0;
  for (let i = 1; i <= RUNS; i += 1) {
    const key = passKey({ sha: ctx.sha, harness: harnessName, models: configuredModels, skill, sealed: cases !== undefined, run: i, content });
    const done: Pass | undefined = journal?.get(key);
    if (done) {
      passes.push(done.runs);
      receipt = addReceipts(receipt, done.receipt);
      resumed += 1;
      continue;
    }
    let run: Awaited<ReturnType<Harness>> | null = null;
    try {
      run = await harness(skill, cases);
    } catch {
      // A pass that could not run counts as an error for every case; the reason is not printed
      // because for sealed cases it may carry case content.
    }
    const runs = encode(run);
    if (run) {
      receipt = addReceipts(receipt, run.receipt);
      journal?.put(key, { runs, receipt: run.receipt });
    }
    passes.push(runs);
  }
  return { passes, receipt, resumed };
}

/** A skill's own evals at the commit, run and judged. */
async function runSkill(ctx: PassContext, skill: string): Promise<{ result: RuleTwoRecord["skills"][string]; receipt: Receipt; resumed: number }> {
  const { git, out, base } = ctx.opts;
  const checks = checksAt(git, ctx.sha, skill) ?? {};
  const positions = safetyPositions(git, ctx.sha, skill, base);
  const content = ["evals.json", "quiver-overrides.json"].map((f) => git.show(ctx.sha, `skills/${skill}/evals/${f}`));
  const res = await runPasses(ctx, skill, undefined, content, (run) => Object.fromEntries(Object.entries(checks).map(([id, texts]) => [id, encodeRun(texts, run?.cases.find((c) => String(c.id) === id))])));
  const cases: RuleTwoRecord["skills"][string]["cases"] = {};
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
  out(`eval ${skill}: ${passed ? "pass" : "FAIL"} (${shown.join(", ") || "no cases ran"})`);
  for (const p of problems) out(p);
  return { result: { passed, cases }, receipt: res.receipt, resumed: res.resumed };
}

/** The sealed cases of one skill, run and judged. Only results leave this function. */
async function runSealed(ctx: PassContext, skill: string, sealed: SealedCase[]): Promise<{ cases: RuleTwoRecord["sealed"]["cases"]; receipt: Receipt; resumed: number }> {
  const evalCases = asEvalCases(sealed);
  const content = [evalCases, sealed.map((c) => c.safety ?? null)];
  const res = await runPasses(ctx, skill, evalCases, content, (run) => Object.fromEntries(sealed.map((c) => [String(c.number), sealedRun(encodeRun(c.assertions, run?.cases.find((r) => r.id === SEALED_ID_BASE + c.number)), sealedPositions(c))])));
  const cases = Object.fromEntries(sealed.map((c) => {
    const runs = res.passes.map((p) => (p[String(c.number)] ?? "error") as SealedRun);
    const safety = sealedSafety(c);
    return [String(c.number), { passed: judgeSealed(runs, safety).passed, safety, runs }];
  }));
  return { cases, receipt: res.receipt, resumed: res.resumed };
}

/** Refuses a working tree whose evals would read files the commit does not hold. */
export function assertCleanTree(git: Git): void {
  const list = (paths: string[]): string => `${paths.slice(0, 5).join(", ")}${paths.length > 5 ? ", ..." : ""}`;
  const dirty = git.dirty();
  if (dirty.length) throw new ConfigError(`the working tree has uncommitted changes (${list(dirty)}); commit or stash them so the record matches the commit`);
  // Ignored files under the evaluated folders would be read by the evals but are not in the commit.
  const extra = git.changedIn(EVALUATED);
  if (extra.length) throw new ConfigError(`the evaluated folders hold files that are not in the commit (${list(extra)}); remove them so the record matches the commit`);
}

function assertCanRelease(opts: ReleaseOptions): void {
  if (opts.k !== RUNS) throw new ConfigError(`--k must be ${RUNS} for a release; the release rule judges a case on ${RUNS} runs`);
  assertCleanTree(opts.git);
  assertReplaceable(opts.recordsDir, opts.git.head(), opts.force);
  if (opts.sealed.length === 0) throw new ConfigError("no sealed cases: pass --sealed <path> or set ARTEMIS_SEALED_CASES to a file or folder outside the repo");
  if (gateAt(opts.git, opts.git.head()) === null) throw new ConfigError(`this commit has no ${GATE_FILE}, so there is no rule to release it under`);
  const upstream = new Set(upstreamOf(opts.git, opts.git.head(), opts.scope === "changed" ? opts.base : undefined));
  const running = opts.skills.filter((s) => upstream.has(s));
  if (running.length) throw new ConfigError(`${running.join(", ")} ${running.length === 1 ? "is" : "are"} vendored from a repo that tests ${running.length === 1 ? "it" : "them"} (upstream_tested in ${GATE_FILE}); a release never runs ${running.length === 1 ? "it" : "them"}`);
  const sealedUpstream = [...new Set(opts.sealed.filter((c) => upstream.has(c.skill)).map((c) => c.skill))];
  if (sealedUpstream.length) throw new ConfigError(`the sealed set holds cases for ${sealedUpstream.join(", ")}, vendored from a repo that tests ${sealedUpstream.length === 1 ? "it" : "them"} (upstream_tested in ${GATE_FILE}); move those cases out of the set`);
  if (opts.scope !== "changed") return;
  if (!opts.base || !opts.changedScope) throw new ConfigError("a changed-only release needs a base");
  if (!(opts.fingerprints && opts.probe)) throw new ConfigError("a changed-only release needs eval fingerprints, and they could not be taken; run npm ci, or release with --full");
  if ((opts.sealedSample ?? 0) < MIN_SEALED_SAMPLE) throw new ConfigError(`--sealed-sample must be at least ${MIN_SEALED_SAMPLE} for a release`);
}

export async function release(given: ReleaseOptions): Promise<RuleTwoRecord> {
  assertCanRelease(given);
  const { journal, ...rest } = given;
  const opts: ReleaseOptions = journal && !Array.isArray(given.scope) ? { ...rest, journal } : rest;
  const picked = opts.sealedRun ? new Set(opts.sealedRun) : null;
  const toRun = (picked ? opts.sealed.filter((c) => picked.has(c.number)) : opts.sealed).toSorted((a, b) => a.number - b.number);
  if (toRun.length === 0) throw new ConfigError("no sealed cases selected to run");
  const sha = opts.git.head();
  const trees = {} as RuleTwoRecord["trees"];
  for (const path of EVALUATED) {
    const id = opts.git.tree(sha, path);
    if (!id) throw new ConfigError(`commit ${sha} has no ${path}/ folder to evaluate`);
    trees[path] = id;
  }
  const ctx: PassContext = { opts, sha };
  let receipt = emptyReceipt();
  let resumed = 0;

  const skills: RuleTwoRecord["skills"] = {};
  for (const skill of opts.skills) {
    const res = await runSkill(ctx, skill);
    receipt = addReceipts(receipt, res.receipt);
    resumed += res.resumed;
    skills[skill] = res.result;
  }
  let sealedCases: RuleTwoRecord["sealed"]["cases"] = {};
  for (const skill of new Set(toRun.map((c) => c.skill))) {
    const res = await runSealed(ctx, skill, toRun.filter((c) => c.skill === skill));
    receipt = addReceipts(receipt, res.receipt);
    resumed += res.resumed;
    sealedCases = { ...sealedCases, ...res.cases };
  }
  for (const c of toRun) opts.out(sealedLine(c.number, sealedCases[String(c.number)]!.runs.filter((r) => r === "pass").length, RUNS));
  const sealedPassed = Object.values(sealedCases).every((c) => c.passed);
  if (resumed) opts.out(`Reused ${resumed} finished skill run(s) from the stopped release of this commit.`);

  const { changed_skills, sample_skills, shared_changes, carried_over = [], never_tested = [] } = opts.changedScope ?? {};
  const changed = opts.scope === "changed";
  const gate = gateAt(opts.git, sha)!;
  const record = writeRecord(opts.recordsDir, {
    rule: gate.rule,
    sha,
    created_at: (opts.now ?? (() => new Date()))().toISOString(),
    k: RUNS,
    harness: opts.harnessName,
    scope: opts.scope,
    ...(changed ? { base: opts.base, changed_skills, sample_skills, shared_changes } : {}),
    carried_over,
    never_tested,
    ...(gate.rule === 3 ? { upstream_skills: upstreamOf(opts.git, sha, changed ? opts.base : undefined) } : {}),
    trees,
    skill_trees: skillTrees(opts.git, sha),
    ...(opts.fingerprints ? { fingerprints: opts.fingerprints, ...(opts.probe ? { probe: opts.probe } : {}) } : {}),
    configured_models: opts.configuredModels,
    models: receipt.models,
    tokens: { input: receipt.inputTokens, output: receipt.outputTokens },
    cost_usd: Number(receipt.costUsd.toFixed(6)),
    skills,
    sealed: {
      count: opts.sealed.length,
      manifest_sha256: sealedManifest(opts.sealed).sha256,
      passed: sealedPassed,
      ...(changed ? { run: toRun.map((c) => c.number), sample: opts.sealedSample } : {}),
      cases: sealedCases,
    },
    passed: Object.values(skills).every((s) => s.passed) && sealedPassed,
    approval: null,
  }, opts.force ? { force: true } : {});
  opts.journal?.clear();
  opts.out(`release ${sha}: ${record.passed ? "passed" : "failed"}; ${receipt.inputTokens} in / ${receipt.outputTokens} out tokens, $${receipt.costUsd.toFixed(4)}; record releases/${sha}.json`);
  return record;
}

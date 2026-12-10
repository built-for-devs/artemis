// `artemis release`: on a clean tree, runs the chosen skills' evals and the chosen sealed cases
// three times each, then writes releases/<sha>.json for the exact commit, with every run in it. A
// full release runs every skill and every sealed case; a changed-only release runs the skills rule
// 2 picks (select.ts) and the sealed cases picked for them. judge.ts decides pass and fail.
// Sealed cases print one line each: number and runs passed. With --runs-only it runs the passes into
// the journal (journal.ts) and writes no record; a later release reuses them.
import { ConfigError } from "../errors.ts";
import { EVALUATED, type Git } from "./git.ts";
import { GATE_FILE, gateAt } from "./gate.ts";
import { RUNS } from "./judge.ts";
import { evaluate, unfinishedLine, type Evaluated, type PassOptions } from "./passes.ts";
import { assertReplaceable, writeRecord, type RuleTwoRecord } from "./record.ts";
import { READ_PATHSPECS } from "./pass-inputs.ts";
import { reusedLines, writeReused, type ReusedPass } from "./reused.ts";
import { skillTrees, upstreamOf } from "./scope.ts";
import { MIN_SEALED_SAMPLE, sealedLine, sealedManifest, type SealedCase } from "./sealed.ts";

/** What a changed-only record says about its scope (select.ts works it out). */
export interface ChangedScope {
  changed_skills: string[];
  sample_skills: string[];
  shared_changes: string[];
  carried_over: string[];
  never_tested: string[];
}

/** `journal`: a run narrowed with --skills neither reads, adds to nor clears it. */
export interface ReleaseOptions extends PassOptions {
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
  /** The probe that took `fingerprints`; both are recorded when taken. */
  probe?: { version: number; sha256: string; commit: string };
  k: number;
  recordsDir: string;
  /** Replace a full, changed-only or approved record for the same commit. */
  force?: boolean;
}

/** Refuses a working tree whose evals would read files the commit does not hold. */
export function assertCleanTree(git: Git): void {
  const list = (paths: string[]): string => `${paths.slice(0, 5).join(", ")}${paths.length > 5 ? ", ..." : ""}`;
  const dirty = git.dirty();
  if (dirty.length) throw new ConfigError(`the working tree has uncommitted changes (${list(dirty)}); commit or stash them so the record matches the commit`);
  // Ignored files where a run can read them are not in the commit.
  const extra = git.changedIn(READ_PATHSPECS);
  if (extra.length) throw new ConfigError(`the folders a run can read hold files that are not in the commit (${list(extra)}); remove them so the record matches the commit`);
}

/** What a record and a --runs-only run both need of the commit: a gate, and no skill its upstream repo tests. */
function assertCanRun(opts: Pick<ReleaseOptions, "git" | "skills" | "sealed">, base?: string): void {
  const { git, skills, sealed } = opts;
  if (gateAt(git, git.head()) === null) throw new ConfigError(`this commit has no ${GATE_FILE}, so there is no rule to release it under`);
  const upstream = new Set(upstreamOf(git, git.head(), base));
  const running = skills.filter((s) => upstream.has(s));
  if (running.length) throw new ConfigError(`${running.join(", ")} ${running.length === 1 ? "is" : "are"} vendored from a repo that tests ${running.length === 1 ? "it" : "them"} (upstream_tested in ${GATE_FILE}); a release never runs ${running.length === 1 ? "it" : "them"}`);
  const sealedUpstream = [...new Set(sealed.filter((c) => upstream.has(c.skill)).map((c) => c.skill))];
  if (sealedUpstream.length) throw new ConfigError(`the sealed set holds cases for ${sealedUpstream.join(", ")}, vendored from a repo that tests ${sealedUpstream.length === 1 ? "it" : "them"} (upstream_tested in ${GATE_FILE}); move those cases out of the set`);
}

function assertCanRelease(opts: ReleaseOptions): void {
  if (opts.k !== RUNS) throw new ConfigError(`--k must be ${RUNS} for a release; the release rule judges a case on ${RUNS} runs`);
  assertCleanTree(opts.git);
  assertReplaceable(opts.recordsDir, opts.git.head(), opts.force);
  if (opts.sealed.length === 0) throw new ConfigError("no sealed cases: pass --sealed <path> or set ARTEMIS_SEALED_CASES to a file or folder outside the repo");
  assertCanRun(opts, opts.scope === "changed" ? opts.base : undefined);
  if (opts.scope !== "changed") return;
  if (!opts.base || !opts.changedScope) throw new ConfigError("a changed-only release needs a base");
  if (!(opts.fingerprints && opts.probe)) throw new ConfigError("a changed-only release needs eval fingerprints, and they could not be taken; run npm ci, or release with --full");
  if ((opts.sealedSample ?? 0) < MIN_SEALED_SAMPLE) throw new ConfigError(`--sealed-sample must be at least ${MIN_SEALED_SAMPLE} for a release`);
}

/** One line per sealed case, in number order: the number and how many runs passed, nothing else. */
function printSealed(out: (line: string) => void, cases: Evaluated["sealed"]): void {
  for (const number of Object.keys(cases).map(Number).sort((a, b) => a - b)) out(sealedLine(number, cases[String(number)]!.runs.filter((r) => r === "pass").length, RUNS));
}

/** Which saved runs were reused, and the Claude Code versions behind all of the runs. */
function printProvenance(out: (line: string) => void, sha: string, reused: ReusedPass[], claude: string[]): void {
  for (const line of reusedLines(reused, sha)) out(line);
  if (claude.length) out(`Claude Code ${claude.join(", ")} ran these evals.`);
}

/** The commit to run: HEAD, which must still be the one the plan was made for. */
function commitToRun(opts: Pick<PassOptions, "git" | "head">): string {
  const sha = opts.git.head();
  if (opts.head && opts.head !== sha) throw new ConfigError(`HEAD moved from ${opts.head.slice(0, 7)} to ${sha.slice(0, 7)} since this release was planned. Nothing ran; run the command again to plan it for the new commit`);
  return sha;
}

const spent = (r: Evaluated["receipt"]): string => `${r.inputTokens} in / ${r.outputTokens} out tokens, $${r.costUsd.toFixed(4)}`;

export interface RunsOnlyOptions extends PassOptions {
  skills: string[];
  sealed: SealedCase[];
}

/** Refuses what --runs-only cannot run. The CLI also calls it before it asks to start. */
export function assertRunsOnly(opts: Pick<RunsOnlyOptions, "git" | "skills" | "sealed">): void {
  assertCleanTree(opts.git);
  if (opts.skills.length === 0 && opts.sealed.length === 0) throw new ConfigError("nothing to run: name skills with --skills, or pass --sealed-only");
  assertCanRun(opts);
}

/**
 * `artemis release --runs-only`: runs the passes into the journal and writes no record. A release
 * with the same inputs reuses them, failures too. Returns whether everything passed.
 */
export async function runsOnly(opts: RunsOnlyOptions): Promise<boolean> {
  const sha = commitToRun(opts);
  assertRunsOnly(opts);
  const { skills, sealed, receipt, reused, claude, unfinished } = await evaluate({ ...opts, keepGoing: true }, sha, opts.skills, opts.sealed);
  printSealed(opts.out, sealed);
  printProvenance(opts.out, sha, reused, claude);
  const count = (what: string, results: { passed: boolean }[]): string[] => (results.length ? [`${results.filter((r) => r.passed).length} of ${results.length} ${what} passed`] : []);
  opts.out(`runs only at ${sha}: ${[...count("skills", Object.values(skills)), ...count("sealed cases", Object.values(sealed))].join(", ")}; ${spent(receipt)}. No record was written; a release with the same inputs reuses these runs.`);
  if (unfinished.length) opts.out(unfinishedLine(unfinished, Boolean(opts.journal)));
  return unfinished.length === 0 && [...Object.values(skills), ...Object.values(sealed)].every((r) => r.passed);
}

export async function release(given: ReleaseOptions): Promise<RuleTwoRecord> {
  const sha = commitToRun(given);
  assertCanRelease(given);
  const { journal, ...rest } = given;
  const opts: ReleaseOptions = journal && !Array.isArray(given.scope) ? { ...rest, journal } : rest;
  const picked = opts.sealedRun ? new Set(opts.sealedRun) : null;
  const toRun = (picked ? opts.sealed.filter((c) => picked.has(c.number)) : opts.sealed).toSorted((a, b) => a.number - b.number);
  if (toRun.length === 0) throw new ConfigError("no sealed cases selected to run");
  const trees = {} as RuleTwoRecord["trees"];
  for (const path of EVALUATED) {
    const id = opts.git.tree(sha, path);
    if (!id) throw new ConfigError(`commit ${sha} has no ${path}/ folder to evaluate`);
    trees[path] = id;
  }
  const { skills, sealed: sealedCases, receipt, keys, reused, claude } = await evaluate(opts, sha, opts.skills, toRun);
  printSealed(opts.out, sealedCases);
  printProvenance(opts.out, sha, reused, claude);
  const sealedPassed = Object.values(sealedCases).every((c) => c.passed);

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
  writeReused(opts.recordsDir, sha, reused);
  // A failed record keeps its passes: releasing again must not re-roll them. A passed one ends them.
  if (record.passed) opts.journal?.clear(keys);
  opts.out(`release ${sha}: ${record.passed ? "passed" : "failed"}; ${spent(receipt)}; record releases/${sha}.json`);
  return record;
}

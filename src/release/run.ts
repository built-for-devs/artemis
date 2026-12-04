// `artemis release`: on a clean tree, runs the chosen skills' evals k times and the chosen sealed
// cases k times, then writes releases/<sha>.json for the exact commit. A full release runs every
// skill and every sealed case; a changed-only release runs the skills affected since its base and
// the sealed cases picked for them. A case passes only when every one of its k runs passes.
// Sealed cases print one line each: number and runs passed.
import { ConfigError } from "../errors.ts";
import { addReceipts, casePassed, emptyReceipt, type Receipt } from "../eval/index.ts";
import type { Harness, HarnessName } from "../harness.ts";
import { EVALUATED, type Git } from "./git.ts";
import { MIN_K, writeRecord, type ReleaseRecord } from "./record.ts";
import { skillTrees } from "./scope.ts";
import { asEvalCases, SEALED_ID_BASE, sealedLine, sealedManifest, type SealedCase } from "./sealed.ts";

export interface ReleaseOptions {
  git: Git;
  harness: Harness;
  harnessName: HarnessName;
  /** Skills to run; `scope` says whether that is the whole catalog, the changed skills, or a narrowed list. */
  skills: string[];
  scope: "all" | "changed" | string[];
  /** The approved commit a changed-only release compares with. */
  base?: string;
  /** The whole sealed set; `sealedRun` picks the numbers to run (default: all). */
  sealed: SealedCase[];
  sealedRun?: number[];
  /** Size of the sealed sample, recorded on a changed-only release. */
  sealedSample?: number;
  /** HEAD's eval fingerprints, recorded when taken, and the probe that took them. */
  fingerprints?: Record<string, string>;
  probe?: { version: number; sha256: string; commit: string };
  /** The draft and judge models the harness was configured with. */
  /** The draft and judge models of the merged config; every record names them. */
  configuredModels: { draft: string; judge: string };
  k: number;
  recordsDir: string;
  out: (line: string) => void;
  now?: () => Date;
  /** Replace a full or approved record for the same commit. */
  force?: boolean;
}

/** Runs the harness k times over the given cases and counts, per case id, the runs that passed. */
async function runK(harness: Harness, skill: string, k: number, cases: Parameters<Harness>[1]): Promise<{ counts: Map<number, number>; receipt: Receipt; failed: boolean }> {
  const counts = new Map<number, number>();
  let receipt = emptyReceipt();
  let failed = false;
  for (let i = 0; i < k; i += 1) {
    try {
      const run = await harness(skill, cases);
      receipt = addReceipts(receipt, run.receipt);
      for (const c of run.cases) counts.set(c.id, (counts.get(c.id) ?? 0) + (casePassed(c) ? 1 : 0));
    } catch {
      // A run that could not start counts as zero passes for every case; the reason is not printed
      // here because for sealed cases it may carry case content.
      failed = true;
    }
  }
  for (const c of cases ?? []) if (!counts.has(c.id)) counts.set(c.id, 0);
  return { counts, receipt, failed };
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

export async function release(opts: ReleaseOptions): Promise<ReleaseRecord> {
  if (!Number.isInteger(opts.k) || opts.k < 1) throw new ConfigError("--k must be a positive integer");
  if (opts.k < MIN_K) throw new ConfigError(`--k must be at least ${MIN_K} for a release`);
  assertCleanTree(opts.git);
  if (opts.sealed.length === 0) throw new ConfigError("no sealed cases: pass --sealed <path> or set ARTEMIS_SEALED_CASES to a file or folder outside the repo");
  if (opts.scope === "changed" && !opts.base) throw new ConfigError("a changed-only release needs a base");
  if (opts.scope === "changed" && !(opts.fingerprints && opts.probe)) {
    throw new ConfigError("a changed-only release needs eval fingerprints, and they could not be taken; run npm ci, or release with --full");
  }
  const run = opts.sealedRun ? new Set(opts.sealedRun) : null;
  const toRun = run ? opts.sealed.filter((c) => run.has(c.number)) : opts.sealed;
  if (toRun.length === 0) throw new ConfigError("no sealed cases selected to run");
  const sha = opts.git.head();
  const trees = {} as ReleaseRecord["trees"];
  for (const path of EVALUATED) {
    const id = opts.git.tree(sha, path);
    if (!id) throw new ConfigError(`commit ${sha} has no ${path}/ folder to evaluate`);
    trees[path] = id;
  }
  let receipt = emptyReceipt();

  const skills: ReleaseRecord["skills"] = {};
  for (const skill of opts.skills) {
    const res = await runK(opts.harness, skill, opts.k, undefined);
    receipt = addReceipts(receipt, res.receipt);
    const cases = Object.fromEntries([...res.counts].sort(([a], [b]) => a - b).map(([id, n]) => [String(id), n]));
    const passed = !res.failed && res.counts.size > 0 && [...res.counts.values()].every((n) => n === opts.k);
    skills[skill] = { passed, cases };
    opts.out(`eval ${skill}: ${passed ? "pass" : "FAIL"} (${Object.entries(cases).map(([id, n]) => `${id} ${n}/${opts.k}`).join(", ") || "no cases ran"})`);
  }

  const sealedCounts = new Map<number, number>();
  const bySkill = new Map<string, SealedCase[]>();
  for (const c of toRun) bySkill.set(c.skill, [...(bySkill.get(c.skill) ?? []), c]);
  for (const [skill, cases] of bySkill) {
    const res = await runK(opts.harness, skill, opts.k, asEvalCases(cases));
    receipt = addReceipts(receipt, res.receipt);
    for (const [id, n] of res.counts) sealedCounts.set(id - SEALED_ID_BASE, n);
  }
  const sealedCases: Record<string, number> = {};
  for (const c of [...toRun].sort((a, b) => a.number - b.number)) {
    const n = sealedCounts.get(c.number) ?? 0;
    sealedCases[String(c.number)] = n;
    opts.out(sealedLine(c.number, n, opts.k));
  }
  const sealedPassed = Object.values(sealedCases).every((n) => n === opts.k);
  const evalsPassed = Object.values(skills).every((s) => s.passed);

  const record = writeRecord(opts.recordsDir, {
    sha,
    created_at: (opts.now ?? (() => new Date()))().toISOString(),
    k: opts.k,
    harness: opts.harnessName,
    scope: opts.scope,
    ...(opts.scope === "changed" ? { base: opts.base, changed_skills: [...opts.skills].sort() } : {}),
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
      cases: sealedCases,
      passed: sealedPassed,
      manifest_sha256: sealedManifest(opts.sealed).sha256,
      ...(opts.scope === "changed" ? { run: toRun.map((c) => c.number).sort((a, b) => a - b), sample: opts.sealedSample ?? 0 } : {}),
    },
    passed: evalsPassed && sealedPassed,
    approval: null,
  }, opts.force ? { force: true } : {});
  opts.out(`release ${sha}: ${record.passed ? "passed" : "failed"}; ${receipt.inputTokens} in / ${receipt.outputTokens} out tokens, $${receipt.costUsd.toFixed(4)}; record releases/${sha}.json`);
  return record;
}

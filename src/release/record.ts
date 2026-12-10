// Release records: one JSON file per commit under releases/, holding the check result for that
// exact sha and, once a person approves that same sha, the approval. A version ships to Quiver
// Hosted only when both are present for the same sha.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ConfigError } from "../errors.ts";
import type { Fingerprinter } from "./fingerprint.ts";
import { EVALUATED, type Git } from "./git.ts";
import { recordProblems } from "./rules.ts";
import { skillTrees } from "./scope.ts";
import { modelProblems, PROBE_BRANCH, probeCommitProblems, ruleProblems, runProblems, usableBaseProblems } from "./verify.ts";
import { BootstrapBaseSchema, isBootstrapBase, parseAnyRecord, parseRelease, SHA, type AnyRecord, type AnyRelease, type BootstrapBase, type ReleaseRecord, type ReleaseRecordInput, type RuleTwoRecord, type RuleTwoRecordInput } from "./schema.ts";

export { ApprovalSchema, BootstrapBaseSchema, MIN_K, ReleaseRecordSchema, TreesSchema, type AnyRecord, type AnyRelease, type BootstrapBase, type ReleaseRecord, type ReleaseRecordInput, type RuleTwoRecord, type RuleTwoRecordInput } from "./schema.ts";

export function recordPath(dir: string, sha: string): string {
  return join(dir, `${sha}.json`);
}

export interface WriteOptions {
  /** Replace a full, changed-only or approved record for the same sha. */
  force?: boolean;
}

/**
 * Refuses when the record on disk for `sha` needs force to be replaced: a full, changed-only or
 * approved one. A failed release is a result too, so running it again is never silent. Only an
 * unapproved record narrowed with --skills is replaced freely.
 */
export function assertReplaceable(dir: string, sha: string, force = false): void {
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return;
  let existing: { scope?: unknown; approval?: unknown; kind?: unknown } = {};
  try {
    existing = JSON.parse(readFileSync(file, "utf8")) as typeof existing;
  } catch {
    existing = { scope: "all" };
  }
  // Checked before --force: a bootstrap base carries a person's acceptance that later releases depend on.
  if (existing.kind === "bootstrap-base") throw new ConfigError(`${sha} is a bootstrap base in ${file}; a release record cannot replace it, even with --force. Release a later commit.`);
  if (!force && (!Array.isArray(existing.scope) || existing.approval)) {
    throw new ConfigError(`${sha} already has a record${existing.approval ? " with an approval" : ""} in ${file}; pass --force to replace it`);
  }
}

/** Writes the record, unless assertReplaceable refuses. */
export function writeRecord(dir: string, record: ReleaseRecordInput, opts?: WriteOptions): ReleaseRecord;
export function writeRecord(dir: string, record: RuleTwoRecordInput, opts?: WriteOptions): RuleTwoRecord;
export function writeRecord(dir: string, record: ReleaseRecordInput | RuleTwoRecordInput, opts?: WriteOptions): AnyRelease;
export function writeRecord(dir: string, record: ReleaseRecordInput | RuleTwoRecordInput, opts: WriteOptions = {}): AnyRelease {
  const parsed = parseRelease(record);
  assertReplaceable(dir, parsed.sha, opts.force);
  mkdirSync(dir, { recursive: true });
  writeFileSync(recordPath(dir, parsed.sha), `${JSON.stringify(parsed, null, 2)}\n`);
  return parsed;
}

export function readRecord(dir: string, sha: string): AnyRecord | null {
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return null;
  const record = parseAnyRecord(JSON.parse(readFileSync(file, "utf8")));
  if (record.sha !== sha) throw new ConfigError(`${file} holds the record for ${record.sha}, not ${sha}`);
  return record;
}

/** Resolves a full sha or a unique prefix (at least 7 characters) to the full sha of a record on disk. */
export function resolveSha(dir: string, ref: string): string {
  const want = ref.trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(want)) throw new ConfigError(`"${ref}" is not a commit sha (7 to 40 hex characters)`);
  const shas = existsSync(dir) ? readdirSync(dir).filter((f) => /^[0-9a-f]{40}\.json$/.test(f)).map((f) => f.slice(0, 40)) : [];
  const hits = shas.filter((s) => s.startsWith(want));
  if (hits.length === 0) throw new ConfigError(`no release record for ${ref} in ${dir}. Run artemis release on that commit first.`);
  if (hits.length > 1) throw new ConfigError(`${ref} matches ${hits.length} release records; give more of the sha`);
  return hits[0]!;
}

export interface ApproveOptions {
  by: string;
  force?: boolean;
  now?: () => Date;
  /** This clone: when given, approve also checks the base chain's trees and the models the release ran. */
  git?: Git;
}

/** Stores the approval in the check record of that exact sha. Refuses a failed, partial or missing check. */
export function approve(dir: string, ref: string, opts: ApproveOptions): AnyRelease {
  const by = opts.by.trim();
  if (!by) throw new ConfigError("--by needs the name of the person approving");
  const sha = resolveSha(dir, ref);
  const record = readRecord(dir, sha);
  if (!record) throw new ConfigError(`no release record for ${sha}`);
  if (record.kind === "bootstrap-base") throw new ConfigError(`${sha} is a bootstrap base, accepted by ${record.approval.by}; it has no results to approve`);
  if (!record.passed) throw new ConfigError(`the checks for ${sha} did not pass; a failed check cannot be approved`);
  if (Array.isArray(record.scope)) throw new ConfigError(`the record for ${sha} covers only ${record.scope.join(", ")}; run artemis release without --skills`);
  if (record.scope === "changed" && record.base && !isApprovedBase(dir, record.base)) {
    throw new ConfigError(`the base of ${sha} (${record.base}) has no approved record or bootstrap base in ${dir}`);
  }
  if (opts.git) {
    const chain = record.scope === "changed" && record.base ? usableBaseProblems(dir, record.base, opts.git).map((p) => `base ${record.base!.slice(0, 7)}: ${p}`) : [];
    const refused = [...chain, ...ruleProblems(sha, opts.git, record), ...("rule" in record ? runProblems(sha, opts.git, record) : []), ...modelProblems(sha, opts.git, record)];
    if (refused.length) throw new ConfigError(`${sha} cannot be approved: ${refused.join("; ")}`);
  }
  const broken = recordProblems({ ...record, approval: null }, sha);
  if (broken.length) throw new ConfigError(`the record for ${sha} breaks the release rules: ${broken.join("; ")}`);
  if (record.approval && !opts.force) {
    throw new ConfigError(`${sha} is already approved by ${record.approval.by} at ${record.approval.at}; pass --force to replace it`);
  }
  return writeRecord(dir, { ...record, approval: { sha, by, at: (opts.now ?? (() => new Date()))().toISOString() } }, { force: true });
}

function readRaw(dir: string, sha: string): unknown {
  if (!SHA.test(sha)) return null;
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * True only when the check record and the approval both exist for this exact sha and every
 * release rule holds (see recordProblems in rules.ts). A bootstrap base is never approved here:
 * it has no results and does not ship.
 */
export function isApproved(dir: string, sha: string): boolean {
  const raw = readRaw(dir, sha);
  if (!raw || isBootstrapBase(raw)) return false;
  return recordProblems(raw, sha).length === 0 && Boolean((raw as { approval?: unknown }).approval);
}

/** True when `sha` may serve as a base: an approved, passed release record or a valid bootstrap base. */
export function isApprovedBase(dir: string, sha: string): boolean {
  const raw = readRaw(dir, sha);
  if (!raw) return false;
  if (isBootstrapBase(raw)) return recordProblems(raw, sha).length === 0;
  return isApproved(dir, sha);
}

export interface ApproveBaseOptions {
  by: string;
  reason: string;
  now?: () => Date;
  /** Fingerprints the commit; without it, or when it fails, the base carries no fingerprints. */
  fingerprinter?: Fingerprinter;
}

/**
 * Writes releases/<sha>.json as a bootstrap base: a commit a person accepts without eval results,
 * only so changed-only releases have a first base. It stores the commit's tree ids so verify can
 * prove later releases changed nothing else. It never replaces an existing record.
 */
export function approveBase(dir: string, git: Git, ref: string, opts: ApproveBaseOptions): BootstrapBase {
  const by = opts.by.trim();
  const reason = opts.reason.trim();
  if (!by) throw new ConfigError("--by needs the name of the person accepting the base");
  if (!reason) throw new ConfigError('--reason needs a sentence saying why this commit is accepted without results');
  const sha = git.resolve(ref.trim());
  if (!sha) throw new ConfigError(`${ref} is not a commit in this clone; fetch it (git fetch origin) and try again`);
  if (existsSync(recordPath(dir, sha))) throw new ConfigError(`${sha} already has a record in ${recordPath(dir, sha)}; a bootstrap base never replaces one`);
  const trees = {} as BootstrapBase["trees"];
  for (const path of EVALUATED) {
    const id = git.tree(sha, path);
    if (!id) throw new ConfigError(`commit ${sha} has no ${path}/ folder`);
    trees[path] = id;
  }
  const at = (opts.now ?? (() => new Date()))().toISOString();
  // A base is compared by fingerprint, so it needs them, from a probe on origin/main: the base's
  // own commit usually predates the probe.
  const prints = opts.fingerprinter ? opts.fingerprinter(sha) : { ok: false as const, reason: "no fingerprinter" };
  if (!prints.ok) throw new ConfigError(`${sha} could not take its eval fingerprints: ${prints.reason}`);
  const where = probeCommitProblems(sha, git, prints.probe);
  if (where.length) throw new ConfigError(`${where.join("; ")}; run approve-base from a commit on ${PROBE_BRANCH}`);
  const fingerprints = { fingerprints: prints.skills, probe: prints.probe };
  const record = BootstrapBaseSchema.parse({ kind: "bootstrap-base", sha, created_at: at, trees, skill_trees: skillTrees(git, sha), ...fingerprints, reason, approval: { sha, by, at } });
  mkdirSync(dir, { recursive: true });
  writeFileSync(recordPath(dir, sha), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

export function formatStatus(record: AnyRecord | null, sha: string): string {
  if (!record) return `${sha}: not checked, not approved`;
  if (record.kind === "bootstrap-base") {
    return `${sha}: bootstrap base accepted by ${record.approval.by} at ${record.approval.at} (${record.reason}); no eval results; does not ship, serves only as a base`;
  }
  const scope = record.scope === "all" ? "" : record.scope === "changed" ? `, changed-only since ${record.base?.slice(0, 7)}: ${(record.changed_skills ?? []).length} skill(s)${"rule" in record ? `, sample of ${(record.sample_skills ?? []).length}, ${record.carried_over.length} carried over untested, ${record.never_tested.length} never tested${record.upstream_skills?.length ? `, ${record.upstream_skills.length} tested upstream` : ""}` : ""}` : `, only ${record.scope.join(", ")}`;
  const checked = `checked ${record.created_at} (${record.passed ? "passed" : "failed"}, rule ${"rule" in record ? record.rule : 1}, k=${record.k}, ${record.harness}${scope})`;
  const approved = record.approval ? `approved by ${record.approval.by} at ${record.approval.at}` : "not approved";
  const ships = record.approval && recordProblems(record, sha).length === 0 ? "ships" : "does not ship";
  return `${sha}: ${checked}; ${approved}; ${ships}`;
}

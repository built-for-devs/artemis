// Release records: one JSON file per commit under releases/, holding the check result for that
// exact sha and, once a person approves that same sha, the approval. A version ships to Quiver
// Hosted only when both are present for the same sha.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ConfigError } from "../errors.ts";
import { recordProblems } from "./rules.ts";
import { ReleaseRecordSchema, SHA, type ReleaseRecord, type ReleaseRecordInput } from "./schema.ts";

export { ApprovalSchema, MIN_K, ReleaseRecordSchema, TreesSchema, type ReleaseRecord, type ReleaseRecordInput } from "./schema.ts";

export function recordPath(dir: string, sha: string): string {
  return join(dir, `${sha}.json`);
}

export interface WriteOptions {
  /** Replace a full or approved record for the same sha. */
  force?: boolean;
}

/** Writes the record. A full (scope "all") or approved record on disk is replaced only with force. */
export function writeRecord(dir: string, record: ReleaseRecordInput, opts: WriteOptions = {}): ReleaseRecord {
  const parsed = ReleaseRecordSchema.parse(record);
  const file = recordPath(dir, parsed.sha);
  if (existsSync(file) && !opts.force) {
    let existing: { scope?: unknown; approval?: unknown } = {};
    try {
      existing = JSON.parse(readFileSync(file, "utf8")) as typeof existing;
    } catch {
      existing = { scope: "all" };
    }
    if (existing.scope === "all" || existing.approval) {
      throw new ConfigError(`${parsed.sha} already has a record${existing.approval ? " with an approval" : ""} in ${file}; pass --force to replace it`);
    }
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(recordPath(dir, parsed.sha), `${JSON.stringify(parsed, null, 2)}\n`);
  return parsed;
}

export function readRecord(dir: string, sha: string): ReleaseRecord | null {
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return null;
  const record = ReleaseRecordSchema.parse(JSON.parse(readFileSync(file, "utf8")));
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
}

/** Stores the approval in the check record of that exact sha. Refuses a failed, partial or missing check. */
export function approve(dir: string, ref: string, opts: ApproveOptions): ReleaseRecord {
  const by = opts.by.trim();
  if (!by) throw new ConfigError("--by needs the name of the person approving");
  const sha = resolveSha(dir, ref);
  const record = readRecord(dir, sha);
  if (!record) throw new ConfigError(`no release record for ${sha}`);
  if (!record.passed) throw new ConfigError(`the checks for ${sha} did not pass; a failed check cannot be approved`);
  if (record.scope !== "all") throw new ConfigError(`the record for ${sha} covers only ${record.scope.join(", ")}; run artemis release without --skills`);
  const broken = recordProblems({ ...record, approval: null }, sha);
  if (broken.length) throw new ConfigError(`the record for ${sha} breaks the release rules: ${broken.join("; ")}`);
  if (record.approval && !opts.force) {
    throw new ConfigError(`${sha} is already approved by ${record.approval.by} at ${record.approval.at}; pass --force to replace it`);
  }
  return writeRecord(dir, { ...record, approval: { sha, by, at: (opts.now ?? (() => new Date()))().toISOString() } }, { force: true });
}

/**
 * True only when the check record and the approval both exist for this exact sha and every
 * release rule holds (see recordProblems in verify.ts).
 */
export function isApproved(dir: string, sha: string): boolean {
  if (!SHA.test(sha)) return false;
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return false;
  try {
    const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
    return recordProblems(raw, sha).length === 0 && Boolean((raw as { approval?: unknown }).approval);
  } catch {
    return false;
  }
}

export function formatStatus(record: ReleaseRecord | null, sha: string): string {
  if (!record) return `${sha}: not checked, not approved`;
  const checked = `checked ${record.created_at} (${record.passed ? "passed" : "failed"}, k=${record.k}, ${record.harness}${record.scope === "all" ? "" : `, only ${record.scope.join(", ")}`})`;
  const approved = record.approval ? `approved by ${record.approval.by} at ${record.approval.at}` : "not approved";
  const ships = record.approval && recordProblems(record, sha).length === 0 ? "ships" : "does not ship";
  return `${sha}: ${checked}; ${approved}; ${ships}`;
}

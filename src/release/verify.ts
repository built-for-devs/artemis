// `artemis verify <sha>`: the two-key gate. Passes only when the record for that exact sha meets
// every rule, carries an approval for the same sha, and its tree ids match the commit's.
// Quiver Hosted's PINNED_VERSION may move only to a sha this accepts.
import { existsSync, readFileSync } from "node:fs";
import { EVALUATED, type Git } from "./git.ts";
import { recordPath } from "./record.ts";
import { recordProblems } from "./rules.ts";
import { SHA } from "./schema.ts";

export { recordProblems } from "./rules.ts";

export interface Verdict {
  ok: boolean;
  problems: string[];
}

/** Eval case ids a skill has at a commit: evals.json plus quiver-overrides.json `new` entries. Null when it has no evals there. */
function caseIds(git: Git, sha: string, skill: string): string[] | null {
  const evals = git.show(sha, `skills/${skill}/evals/evals.json`);
  if (evals === null) return null;
  const ids = new Set<string>();
  try {
    for (const e of (JSON.parse(evals) as { evals?: { id?: unknown }[] }).evals ?? []) ids.add(String(e.id));
    const over = git.show(sha, `skills/${skill}/evals/quiver-overrides.json`);
    if (over !== null) for (const e of (JSON.parse(over) as { new?: { id?: unknown }[] }).new ?? []) ids.add(String(e.id));
  } catch {
    return [];
  }
  return [...ids].sort((a, b) => Number(a) - Number(b));
}

/**
 * `manifest` is the sealed set's identity (sealedManifest) when the sealed cases are at hand; then
 * the record's hash and count must match it. Without it, the record must still carry a hash and a
 * result for every sealed case number it counts.
 */
export function verify(dir: string, sha: string, git: Git, manifest?: { sha256: string; count: number }): Verdict {
  if (!SHA.test(sha)) return { ok: false, problems: [`"${sha}" is not a full commit sha`] };
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return { ok: false, problems: [`no release record for ${sha}`] };
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    return { ok: false, problems: [`${file}: ${err instanceof Error ? err.message : String(err)}`] };
  }
  const problems = recordProblems(raw, sha);
  const record = raw as { approval?: unknown; trees?: Record<string, string> };
  if (!record.approval) problems.push(`${sha} is not approved`);
  for (const path of EVALUATED) {
    const actual = git.tree(sha, path);
    if (actual === null) problems.push(`commit ${sha} or its ${path}/ folder not found in this clone`);
    else if (record.trees?.[path] !== actual) problems.push(`the ${path} tree in the record (${record.trees?.[path] ?? "none"}) is not the commit's (${actual})`);
  }
  // The record must cover every skill the commit ships (adapters carry no evals; their tree id is checked above).
  const files = git.files(sha, "skills");
  if (files === null) problems.push(`commit ${sha} not found in this clone`);
  else {
    const shipped = new Set(files.map((f) => /^skills\/([a-z0-9][a-z0-9-]*)\/SKILL\.md$/.exec(f)?.[1]).filter((n): n is string => Boolean(n) && n !== "conventions"));
    const covered = new Set(Object.keys((raw as { skills?: Record<string, unknown> }).skills ?? {}));
    const missing = [...shipped].filter((n) => !covered.has(n)).sort();
    if (missing.length) problems.push(`the record has no results for ${missing.length} skill(s) at that commit: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? ", ..." : ""}`);
  }
  // Every case of every skill at that commit has a result: evals.json ids plus overrides' new ids.
  const recorded = (raw as { skills?: Record<string, { cases?: Record<string, number> }> }).skills ?? {};
  for (const [skill, result] of Object.entries(recorded)) {
    const want = caseIds(git, sha, skill);
    if (want === null) continue;
    const have = new Set(Object.keys(result.cases ?? {}));
    const missing = want.filter((id) => !have.has(id));
    const extra = [...have].filter((id) => !want.includes(id));
    if (missing.length) problems.push(`${skill}: no result for case ${missing.join(", ")} of its evals at that commit`);
    if (extra.length) problems.push(`${skill}: results for case ${extra.join(", ")}, which its evals at that commit do not have`);
  }
  const sealed = (raw as { sealed?: { count?: number; manifest_sha256?: string } }).sealed;
  if (!sealed || !sealed.count) problems.push("the record has no sealed-case results");
  if (manifest && sealed) {
    if (sealed.manifest_sha256 !== manifest.sha256) problems.push("the sealed manifest at hand is not the one this record ran");
    if (sealed.count !== manifest.count) problems.push(`the record counts ${sealed.count ?? 0} sealed cases; the sealed manifest at hand has ${manifest.count}`);
  }
  return { ok: problems.length === 0, problems };
}

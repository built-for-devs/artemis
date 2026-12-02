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

export function verify(dir: string, sha: string, git: Git): Verdict {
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
  const sealed = (raw as { sealed?: { count?: number } }).sealed;
  if (!sealed || !sealed.count) problems.push("the record has no sealed-case results");
  return { ok: problems.length === 0, problems };
}

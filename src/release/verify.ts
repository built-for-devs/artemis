// `artemis verify <sha>`: the two-key gate. Passes only when the record for that exact sha meets
// every rule, carries an approval for the same sha, and its tree ids match the commit's.
// A changed-only record must also prove every skill it did not run is byte-identical to its base,
// that no shared input changed, and that its base is itself approved (a verified release, or a
// bootstrap base a person accepted). A bootstrap base never verifies on its own.
// Quiver Hosted's PINNED_VERSION may move only to a sha this accepts.
import { existsSync, readFileSync } from "node:fs";
import { EVALUATED, type Git } from "./git.ts";
import { recordPath } from "./record.ts";
import { recordProblems } from "./rules.ts";
import { SHA, isBootstrapBase } from "./schema.ts";
import type { Fingerprinter } from "./fingerprint.ts";
import { selectAffected } from "./scope.ts";
import { selectSealed } from "./sealed.ts";

export { recordProblems } from "./rules.ts";

export interface Verdict {
  ok: boolean;
  problems: string[];
}

/** The sealed set at hand: its identity, and its cases' numbers and skills (to recompute a changed-only pick). */
export interface SealedAtHand {
  sha256: string;
  count: number;
  cases?: readonly { number: number; skill: string }[];
}

/** How many bases a chain may have before verify stops following it. */
export const MAX_BASE_CHAIN = 100;

/** Eval case ids a skill has at a commit: evals.json plus quiver-overrides.json `new` entries. Null when it has no evals there. */
export function caseIds(git: Git, sha: string, skill: string): string[] | null {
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

function readJson(dir: string, sha: string): { raw?: unknown; problem?: string } {
  const file = recordPath(dir, sha);
  if (!existsSync(file)) return { problem: `no release record for ${sha}` };
  try {
    return { raw: JSON.parse(readFileSync(file, "utf8")) };
  } catch (err) {
    return { problem: `${file}: ${err instanceof Error ? err.message : String(err)}` };
  }
}

function treeProblems(sha: string, git: Git, trees: Record<string, string> | undefined): string[] {
  const problems: string[] = [];
  for (const path of EVALUATED) {
    const actual = git.tree(sha, path);
    if (actual === null) problems.push(`commit ${sha} or its ${path}/ folder not found in this clone`);
    else if (trees?.[path] !== actual) problems.push(`the ${path} tree in the record (${trees?.[path] ?? "none"}) is not the commit's (${actual})`);
  }
  return problems;
}

function skillTreeProblems(sha: string, git: Git, recorded: Record<string, string> | undefined): string[] {
  if (!recorded) return [];
  const problems: string[] = [];
  const files = git.files(sha, "skills") ?? [];
  const actual = new Set(files.map((f) => f.split("/")).filter((parts) => parts.length > 2).map((parts) => parts[1]!));
  for (const name of actual) {
    const id = git.tree(sha, `skills/${name}`);
    if ((recorded[name] ?? null) !== id) problems.push(`the skills/${name} tree in the record (${recorded[name] ?? "none"}) is not the commit's (${id ?? "none"})`);
  }
  for (const name of Object.keys(recorded)) if (!actual.has(name)) problems.push(`the record has a tree for skills/${name}, which the commit does not have`);
  return problems;
}

/** A bootstrap base: valid, accepted by a named person, and its tree ids match the commit. */
export function verifyBootstrapBase(dir: string, sha: string, git: Git): Verdict {
  const { raw, problem } = readJson(dir, sha);
  if (problem) return { ok: false, problems: [problem] };
  if (!isBootstrapBase(raw)) return { ok: false, problems: [`${sha} is not a bootstrap base`] };
  const r = raw as { trees?: Record<string, string>; skill_trees?: Record<string, string> };
  const problems = [...recordProblems(raw, sha), ...treeProblems(sha, git, r.trees), ...skillTreeProblems(sha, git, r.skill_trees)];
  return { ok: problems.length === 0, problems };
}

/** The base of a changed-only record must be a verified release or a valid bootstrap base. */
const sortKeys = (o: Record<string, string>): [string, string][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function baseProblems(dir: string, base: string, git: Git, seen: Set<string>, fingerprinter?: Fingerprinter): string[] {
  if (seen.has(base)) return [`the base chain loops back to ${base}`];
  if (seen.size >= MAX_BASE_CHAIN) return [`the base chain is longer than ${MAX_BASE_CHAIN} records`];
  const { raw, problem } = readJson(dir, base);
  if (problem) return [`base ${base}: ${problem}; the base must be an approved release or bootstrap base`];
  const verdict = isBootstrapBase(raw) ? verifyBootstrapBase(dir, base, git) : verifyChain(dir, base, git, undefined, new Set([...seen, base]), fingerprinter);
  return verdict.problems.map((p) => `base ${base.slice(0, 7)}: ${p}`);
}

/** The commit's skills and cases have results: every shipped skill for a full release, every case of each recorded skill. */
function coverageProblems(sha: string, git: Git, skills: Record<string, { cases?: Record<string, number> }>, full: boolean): string[] {
  const problems: string[] = [];
  if (full) {
    const files = git.files(sha, "skills");
    if (files === null) problems.push(`commit ${sha} not found in this clone`);
    else {
      const shipped = new Set(files.map((f) => /^skills\/([a-z0-9][a-z0-9-]*)\/SKILL\.md$/.exec(f)?.[1]).filter((n): n is string => Boolean(n) && n !== "conventions"));
      const missing = [...shipped].filter((n) => !(n in skills)).sort();
      if (missing.length) problems.push(`the record has no results for ${missing.length} skill(s) at that commit: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? ", ..." : ""}`);
    }
  }
  for (const [skill, result] of Object.entries(skills)) {
    const want = caseIds(git, sha, skill);
    if (want === null) continue;
    const have = new Set(Object.keys(result.cases ?? {}));
    const missing = want.filter((id) => !have.has(id));
    const extra = [...have].filter((id) => !want.includes(id));
    if (missing.length) problems.push(`${skill}: no result for case ${missing.join(", ")} of its evals at that commit`);
    if (extra.length) problems.push(`${skill}: results for case ${extra.join(", ")}, which its evals at that commit do not have`);
  }
  return problems;
}

/** A changed-only record ran every affected skill, and every other skill is byte-identical to its base. */
function changedProblems(sha: string, base: string, git: Git, changed: string[], recorded: Record<string, string> | undefined, fingerprinter?: Fingerprinter): string[] {
  let sel;
  try {
    sel = selectAffected(git, base, sha, fingerprinter);
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
  const problems: string[] = [];
  if (sel.fingerprints && recorded && JSON.stringify(sortKeys(recorded)) !== JSON.stringify(sortKeys(sel.fingerprints))) {
    problems.push("the record's eval fingerprints are not the commit's");
  }
  for (const reason of sel.full) problems.push(`${reason}; this needs a full release (artemis release --full), not a changed-only one`);
  if (sel.full.length && sel.note) problems.push(sel.note);
  const ran = new Set(changed);
  const missed = sel.skills.filter((s) => !ran.has(s));
  if (missed.length) problems.push(`skill(s) changed since base ${base.slice(0, 7)} but not run: ${missed.join(", ")}`);
  for (const name of sel.all) {
    if (ran.has(name)) continue;
    const before = git.tree(base, `skills/${name}`);
    const after = git.tree(sha, `skills/${name}`);
    if (before === null || before !== after) problems.push(`skills/${name} is not run by this record but differs from base ${base.slice(0, 7)}`);
  }
  return problems;
}

function sealedProblems(raw: unknown, sha: string, sealedAtHand?: SealedAtHand): string[] {
  const r = raw as { scope?: unknown; changed_skills?: string[]; sealed?: { count?: number; manifest_sha256?: string; run?: number[]; sample?: number } };
  const sealed = r.sealed;
  const problems: string[] = [];
  if (!sealed || !sealed.count) problems.push("the record has no sealed-case results");
  if (!sealedAtHand || !sealed) return problems;
  if (sealed.manifest_sha256 !== sealedAtHand.sha256) problems.push("the sealed manifest at hand is not the one this record ran");
  if (sealed.count !== sealedAtHand.count) problems.push(`the record counts ${sealed.count ?? 0} sealed cases; the sealed manifest at hand has ${sealedAtHand.count}`);
  if (r.scope === "changed" && sealedAtHand.cases) {
    const want = selectSealed(sealedAtHand.cases, r.changed_skills ?? [], sealed.sample ?? 0, sha);
    const got = [...(sealed.run ?? [])].sort((a, b) => a - b);
    if (want.join(",") !== got.join(",")) problems.push(`the record ran sealed case(s) ${got.join(", ") || "none"}; the changed skills and a sample of ${sealed.sample ?? 0} give ${want.join(", ") || "none"}`);
  }
  return problems;
}

function verifyChain(dir: string, sha: string, git: Git, sealedAtHand: SealedAtHand | undefined, seen: Set<string>, fingerprinter?: Fingerprinter): Verdict {
  if (!SHA.test(sha)) return { ok: false, problems: [`"${sha}" is not a full commit sha`] };
  const { raw, problem } = readJson(dir, sha);
  if (problem) return { ok: false, problems: [problem] };
  if (isBootstrapBase(raw)) {
    return { ok: false, problems: [`${sha} is a bootstrap base: a commit accepted without eval results. It never ships on its own; it serves only as the base of a changed-only release.`] };
  }
  const problems = recordProblems(raw, sha);
  const record = raw as { approval?: unknown; scope?: unknown; base?: string; changed_skills?: string[]; fingerprints?: Record<string, string>; trees?: Record<string, string>; skill_trees?: Record<string, string>; skills?: Record<string, { cases?: Record<string, number> }> };
  if (!record.approval) problems.push(`${sha} is not approved`);
  problems.push(...treeProblems(sha, git, record.trees), ...skillTreeProblems(sha, git, record.skill_trees));
  const changed = record.scope === "changed";
  problems.push(...coverageProblems(sha, git, record.skills ?? {}, !changed));
  if (changed && record.base && SHA.test(record.base)) {
    problems.push(...changedProblems(sha, record.base, git, record.changed_skills ?? [], record.fingerprints, fingerprinter));
    problems.push(...baseProblems(dir, record.base, git, seen, fingerprinter));
  }
  problems.push(...sealedProblems(raw, sha, sealedAtHand));
  return { ok: problems.length === 0, problems };
}

/**
 * `sealedAtHand` is the sealed set's identity (sealedManifest, plus its cases' numbers and skills)
 * when the sealed cases are at hand; then the record's hash and count must match it, and a
 * changed-only record must have run exactly the cases its changed skills and sample pick. Without
 * it, the record must still carry a hash and a result for every sealed case it lists.
 */
export function verify(dir: string, sha: string, git: Git, sealedAtHand?: SealedAtHand, fingerprinter?: Fingerprinter): Verdict {
  return verifyChain(dir, sha, git, sealedAtHand, new Set([sha]), fingerprinter);
}

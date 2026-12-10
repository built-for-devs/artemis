// `artemis verify <sha>`: the two-key gate. Passes only when the record for that exact sha meets
// every rule, carries an approval for the same sha, and its tree ids match the commit's.
// A record is held to the rule of its own commit: rule 2 when the commit has release-gate/gate.json,
// rule 1 when it does not. A changed-only record must also prove every skill it did not run is
// byte-identical to its base, that it ran what its rule asks for, and that its base is itself
// approved (a verified release, or a bootstrap base a person accepted). A bootstrap base never
// verifies on its own.
// Quiver Hosted's PINNED_VERSION may move only to a sha this accepts.
import { existsSync, readFileSync } from "node:fs";
import { EVALUATED, type Git } from "./git.ts";
import { checksAt, GATE_FILE, gateAt, safetyPositions } from "./gate.ts";
import { ERROR_RUN } from "./judge.ts";
import { recordPath } from "./record.ts";
import { recordProblems } from "./rules.ts";
import { SHA, isBootstrapBase, ruleOf, RuleTwoRecordSchema, type RuleTwoRecord } from "./schema.ts";
import type { Fingerprinter } from "./fingerprint.ts";
import { RELEASE_MODELS_FILE, releaseModelsAt, sameModel } from "./release-models-reader.ts";
import { selectAffected, upstreamOf } from "./scope.ts";
import { baseFacts, selectRuleTwo } from "./select.ts";
import { sealedSafety, selectSealed } from "./sealed.ts";

export { recordProblems } from "./rules.ts";

export interface Verdict {
  ok: boolean;
  problems: string[];
  /** What verify could not check and why; never a reason to fail. */
  notes?: string[];
}

/** A verdict; notes only when there are some. */
const verdict = (problems: string[], notes: string[]): Verdict => ({ ok: problems.length === 0, problems, ...(notes.length ? { notes } : {}) });

interface Checked {
  problems: string[];
  notes: string[];
}

type WithPrints = { sha?: string; fingerprints?: Record<string, string>; probe?: { version: number; sha256: string; commit: string } };

/** The branch whose commits may supply a record's probe. */
export const PROBE_BRANCH = "origin/main";

/**
 * Where a record's probe came from: its own commit, or a commit on origin/main. Never a commit
 * the record's author picked off to the side, which could carry a probe that sees nothing.
 */
export function probeCommitProblems(sha: string, git: Git, probe: { commit: string } | undefined): string[] {
  if (!probe) return [];
  const short = probe.commit.slice(0, 7);
  if (!git.resolve(probe.commit)) return [`the probe commit ${short} is not in this clone; fetch it (git fetch origin) and verify again`];
  if (probe.commit === sha || git.distance(probe.commit, PROBE_BRANCH) !== null) return [];
  return [`the probe commit ${short} is neither the record's own commit nor on ${PROBE_BRANCH}`];
}

/**
 * The record's fingerprints are the commit's, recomputed with the probe that took them (from the
 * probe's own commit, so a later, better probe never fails an older record).
 */
export function fingerprintProblems(sha: string, git: Git, record: WithPrints, fingerprinter?: Fingerprinter): Checked {
  const where = probeCommitProblems(sha, git, record.probe);
  if (where.length) return { problems: where, notes: [] };
  if (!fingerprinter || !record.fingerprints || !record.probe) return { problems: [], notes: [] };
  const res = fingerprinter(sha, record.probe.commit);
  if (!res.ok) return { problems: [`could not recompute the record's eval fingerprints: ${res.reason}`], notes: [] };
  const problems: string[] = [];
  if (res.probe.sha256 !== record.probe.sha256 || res.probe.version !== record.probe.version) problems.push(`the record's probe is not the one at ${record.probe.commit.slice(0, 7)}`);
  if (JSON.stringify(sortKeys(record.fingerprints)) !== JSON.stringify(sortKeys(res.skills))) problems.push("the record's eval fingerprints are not the commit's");
  return { problems, notes: [] };
}

/**
 * The release ran the release models of its own commit (src/release/models.ts). A commit from
 * before that file existed falls back to its config defaults, which releases ran then. Every
 * model the receipt names must be one of them too; a receipt that names none is not checked.
 */
export function modelProblems(sha: string, git: Git, record: { configured_models?: { draft: string; judge: string }; models?: readonly string[] }): string[] {
  const ran = record.configured_models;
  if (!ran) return [];
  const { models: want, from } = releaseModelsAt(git, sha);
  const problems: string[] = [];
  if (ran.draft !== want.draft || ran.judge !== want.judge) {
    const prefix = `the release ran draft ${ran.draft} and judge ${ran.judge}`;
    problems.push(from === "release"
      ? `${prefix}; releases at that commit run draft ${want.draft ?? "none"} and judge ${want.judge ?? "none"} (${RELEASE_MODELS_FILE}). Release again.`
      : `${prefix}; the defaults at that commit are ${want.draft ?? "none"} and ${want.judge ?? "none"}. Unset the model overrides and release again.`);
  }
  const allowed = [...new Set([want.draft, want.judge].filter((m): m is string => m !== null))];
  for (const m of record.models ?? []) {
    if (!allowed.some((w) => sameModel(m, w))) problems.push(`the release's receipt names ${m}, which is not a release model at that commit (${allowed.join(", ") || "none"}). Release again.`);
  }
  return problems;
}

/** The sealed set at hand: its identity, and its cases' numbers and skills (to recompute a changed-only pick). */
export interface SealedAtHand {
  sha256: string;
  count: number;
  cases?: readonly { number: number; skill: string; safety?: string[] }[];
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

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * The record claims the rule its commit is released under. A commit without a gate file falls
 * under rule 1 only when its history never had one, so deleting the file is no way back.
 */
export function ruleProblems(sha: string, git: Git, raw: unknown): string[] {
  let want: number;
  try {
    want = gateAt(git, sha)?.rule ?? 1;
  } catch (err) {
    return [message(err)];
  }
  const claimed = ruleOf(raw);
  if (claimed !== want) return [`the record claims rule ${String(claimed)}, but releases at that commit follow rule ${want}${want === 1 ? ` (it has no ${GATE_FILE})` : ""}`];
  if (want === 1 && git.touched(sha, GATE_FILE)) return [`${GATE_FILE} was removed before that commit (or this clone is shallow, so that cannot be ruled out); put it back and release again`];
  return [];
}

const same = (a: readonly (string | number)[], b: readonly (string | number)[]): boolean => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/** Rule 2: every recorded run grades exactly the checks the case has at the commit, and the safety checks are the marked ones. */
export function runProblems(sha: string, git: Git, r: RuleTwoRecord): string[] {
  const problems: string[] = [];
  for (const [skill, result] of Object.entries(r.skills)) {
    let checks: Record<string, string[]>;
    let safety: Record<string, number[]>;
    try {
      checks = checksAt(git, sha, skill) ?? {};
      safety = safetyPositions(git, sha, skill, r.base);
    } catch (err) {
      problems.push(message(err));
      continue;
    }
    for (const id of Object.keys(checks)) if (!result.cases[id]) problems.push(`${skill}: no result for case ${id} of its evals at that commit`);
    for (const [id, c] of Object.entries(result.cases)) {
      const texts = checks[id];
      if (!texts) {
        problems.push(`${skill}: results for case ${id}, which its evals at that commit do not have`);
        continue;
      }
      c.runs.forEach((run, i) => {
        if (run !== ERROR_RUN && run.length !== texts.length) problems.push(`${skill} case ${id}: run ${i + 1} grades ${run.length} checks; the case has ${texts.length} at that commit`);
      });
      if (!same(c.safety, safety[id]!)) problems.push(`${skill} case ${id}: the record's safety checks (${c.safety.join(", ") || "none"}) are not the ones marked in git (${safety[id]!.join(", ") || "none"})`);
    }
  }
  return problems;
}

/** Rule 2, changed-only: the record ran exactly the changed skills and the fixed sample, and names every skill left untested. */
function ruleTwoChangedProblems(dir: string, sha: string, git: Git, r: RuleTwoRecord, fingerprinter?: Fingerprinter): string[] {
  const base = r.base!;
  let want;
  try {
    const sel = selectAffected(git, base, sha, fingerprinter, r.probe?.commit ?? sha);
    if (sel.method !== "fingerprint") return [`the skills this release had to run cannot be worked out: ${sel.note ?? "no eval fingerprints"}`];
    want = selectRuleTwo(git, sel, baseFacts(dir, base));
  } catch (err) {
    return [message(err)];
  }
  const problems = want.full.map((reason) => `${reason}; this needs a full release (artemis release --full), not a changed-only one`);
  const compare = (label: string, got: readonly string[], wanted: readonly string[]): void => {
    const missing = wanted.filter((s) => !got.includes(s));
    const extra = got.filter((s) => !wanted.includes(s));
    if (missing.length) problems.push(`${label} leaves out ${missing.join(", ")} (compared with base ${base.slice(0, 7)})`);
    if (extra.length) problems.push(`${label} names ${extra.join(", ")}, which the rule does not (compared with base ${base.slice(0, 7)})`);
  };
  compare("changed_skills", r.changed_skills ?? [], want.changed);
  compare("sample_skills", r.sample_skills ?? [], want.sample);
  compare("carried_over", r.carried_over, want.carried);
  compare("never_tested", r.never_tested, want.never);
  if (want.shared.length > 0 !== (r.shared_changes ?? []).length > 0) problems.push(want.shared.length ? `shared_changes is empty, but: ${want.shared.join("; ")}` : "shared_changes names a change, but there is none");
  return problems;
}

/**
 * Rule 3: the record's upstream_skills are exactly the skills its commit's gate says a release never
 * runs. Adds any mismatch to `problems` and returns the list the commit gives.
 */
function upstreamProblems(sha: string, git: Git, r: RuleTwoRecord, problems: string[]): string[] {
  let want: string[];
  try {
    want = upstreamOf(git, sha, r.scope === "changed" ? r.base : undefined);
  } catch (err) {
    problems.push(message(err));
    return [];
  }
  const got = r.upstream_skills ?? [];
  const missing = want.filter((s) => !got.includes(s));
  const extra = got.filter((s) => !want.includes(s));
  if (missing.length) problems.push(`upstream_skills leaves out ${missing.join(", ")}, vendored from a repo in upstream_tested at that commit`);
  if (extra.length) problems.push(`upstream_skills names ${extra.join(", ")}, which no repo in upstream_tested at that commit tests`);
  return want;
}

/** A bootstrap base: valid, accepted by a named person, and its tree ids match the commit. */
export function verifyBootstrapBase(dir: string, sha: string, git: Git, fingerprinter?: Fingerprinter): Verdict {
  const { raw, problem } = readJson(dir, sha);
  if (problem) return { ok: false, problems: [problem] };
  if (!isBootstrapBase(raw)) return { ok: false, problems: [`${sha} is not a bootstrap base`] };
  const r = raw as WithPrints & { trees?: Record<string, string>; skill_trees?: Record<string, string> };
  const prints = fingerprintProblems(sha, git, r, fingerprinter);
  const problems = [...recordProblems(raw, sha), ...treeProblems(sha, git, r.trees), ...skillTreeProblems(sha, git, r.skill_trees), ...prints.problems];
  return verdict(problems, prints.notes);
}

/**
 * Whether `sha` can serve as a base, without running evals or the probe: a valid bootstrap base,
 * or an approved, passed release record whose trees match the commit and whose own base chain
 * holds. `findBase` and `approve` use it; `verify` checks the chain fully.
 */
export function usableBaseProblems(dir: string, sha: string, git: Git, seen: Set<string> = new Set()): string[] {
  if (seen.has(sha)) return [`the base chain loops back to ${sha}`];
  if (seen.size >= MAX_BASE_CHAIN) return [`the base chain is longer than ${MAX_BASE_CHAIN} records`];
  const { raw, problem } = readJson(dir, sha);
  if (problem) return [problem];
  if (isBootstrapBase(raw)) return verifyBootstrapBase(dir, sha, git).problems;
  const r = raw as { approval?: unknown; passed?: unknown; scope?: unknown; base?: string; trees?: Record<string, string>; skill_trees?: Record<string, string>; probe?: { commit: string } };
  const problems = [...recordProblems(raw, sha), ...ruleProblems(sha, git, raw), ...treeProblems(sha, git, r.trees), ...skillTreeProblems(sha, git, r.skill_trees), ...probeCommitProblems(sha, git, r.probe)];
  if (!r.approval) problems.push(`${sha} is not approved`);
  if (r.passed !== true) problems.push(`${sha} did not pass`);
  if (Array.isArray(r.scope)) problems.push(`${sha} was narrowed with --skills`);
  if (r.scope === "changed" && r.base) problems.push(...usableBaseProblems(dir, r.base, git, new Set([...seen, sha])).map((p) => `base ${r.base!.slice(0, 7)}: ${p}`));
  return problems;
}

/** The base of a changed-only record must be a verified release or a valid bootstrap base. */
const sortKeys = (o: Record<string, string>): [string, string][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

function baseProblems(dir: string, base: string, git: Git, seen: Set<string>, fingerprinter?: Fingerprinter): Checked {
  if (seen.has(base)) return { problems: [`the base chain loops back to ${base}`], notes: [] };
  if (seen.size >= MAX_BASE_CHAIN) return { problems: [`the base chain is longer than ${MAX_BASE_CHAIN} records`], notes: [] };
  const { raw, problem } = readJson(dir, base);
  if (problem) return { problems: [`base ${base}: ${problem}; the base must be an approved release or bootstrap base`], notes: [] };
  const verdict = isBootstrapBase(raw) ? verifyBootstrapBase(dir, base, git, fingerprinter) : verifyChain(dir, base, git, undefined, new Set([...seen, base]), fingerprinter);
  const tag = (p: string): string => `base ${base.slice(0, 7)}: ${p}`;
  return { problems: verdict.problems.map(tag), notes: (verdict.notes ?? []).map(tag) };
}

/** The commit's skills and cases have results: every shipped skill for a full release, every case of each recorded skill. */
function coverageProblems(sha: string, git: Git, skills: Record<string, { cases?: Record<string, unknown> }>, full: boolean, casesChecked = false, upstream: readonly string[] = []): string[] {
  const problems: string[] = [];
  if (full) {
    const files = git.files(sha, "skills");
    if (files === null) problems.push(`commit ${sha} not found in this clone`);
    else {
      const shipped = new Set(files.map((f) => /^skills\/([a-z0-9][a-z0-9-]*)\/SKILL\.md$/.exec(f)?.[1]).filter((n): n is string => Boolean(n) && n !== "conventions"));
      const missing = [...shipped].filter((n) => !(n in skills) && !upstream.includes(n)).sort();
      if (missing.length) problems.push(`the record has no results for ${missing.length} skill(s) at that commit: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? ", ..." : ""}`);
    }
  }
  if (casesChecked) return problems;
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
function changedProblems(sha: string, base: string, git: Git, changed: string[], probeAt: string, fingerprinter?: Fingerprinter): string[] {
  let sel;
  try {
    // Both commits are measured with the record's own probe.
    sel = selectAffected(git, base, sha, fingerprinter, probeAt);
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
  const problems: string[] = [];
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
  const r = raw as { scope?: unknown; changed_skills?: string[]; skills?: Record<string, unknown>; sealed?: { count?: number; manifest_sha256?: string; run?: number[]; sample?: number; cases?: Record<string, unknown> } };
  const ruleTwo = ruleOf(raw) !== 1;
  const sealed = r.sealed;
  const problems: string[] = [];
  if (!sealed || !sealed.count) problems.push("the record has no sealed-case results");
  if (!sealedAtHand || !sealed) return problems;
  if (sealed.manifest_sha256 !== sealedAtHand.sha256) problems.push("the sealed manifest at hand is not the one this record ran");
  if (sealed.count !== sealedAtHand.count) problems.push(`the record counts ${sealed.count ?? 0} sealed cases; the sealed manifest at hand has ${sealedAtHand.count}`);
  if (r.scope === "changed" && sealedAtHand.cases) {
    const want = selectSealed(sealedAtHand.cases, ruleTwo ? Object.keys(r.skills ?? {}) : (r.changed_skills ?? []), sealed.sample ?? 0, sha);
    const got = [...(sealed.run ?? [])].sort((a, b) => a - b);
    if (want.join(",") !== got.join(",")) problems.push(`the record ran sealed case(s) ${got.join(", ") || "none"}; the changed skills and a sample of ${sealed.sample ?? 0} give ${want.join(", ") || "none"}`);
  }
  const upstream = (r as { upstream_skills?: string[] }).upstream_skills ?? [];
  const held = [...new Set((sealedAtHand.cases ?? []).filter((c) => upstream.includes(c.skill)).map((c) => c.skill))];
  if (held.length) problems.push(`the sealed set at hand holds cases for ${held.join(", ")}, which upstream_skills lists; a rule 3 release never runs them`);
  if (ruleTwo) {
    for (const c of sealedAtHand.cases ?? []) {
      const got = (sealed.cases?.[String(c.number)] as { safety?: string } | undefined)?.safety;
      if (got !== undefined && got !== sealedSafety(c)) problems.push(`sealed case ${c.number} is recorded with safety "${got}"; the set at hand says "${sealedSafety(c)}"`);
    }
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
  const record = raw as WithPrints & { approval?: unknown; scope?: unknown; base?: string; changed_skills?: string[]; configured_models?: { draft: string; judge: string }; models?: string[]; trees?: Record<string, string>; skill_trees?: Record<string, string>; skills?: Record<string, { cases?: Record<string, unknown> }> };
  problems.push(...ruleProblems(sha, git, raw));
  const ruleTwo = ruleOf(raw) === 1 ? null : RuleTwoRecordSchema.safeParse(raw);
  if (ruleTwo?.success) problems.push(...runProblems(sha, git, ruleTwo.data));
  if (!record.approval) problems.push(`${sha} is not approved`);
  problems.push(...treeProblems(sha, git, record.trees), ...skillTreeProblems(sha, git, record.skill_trees), ...modelProblems(sha, git, record));
  const prints = fingerprintProblems(sha, git, record, fingerprinter);
  problems.push(...prints.problems);
  const notes = [...prints.notes];
  const changed = record.scope === "changed";
  const upstream = ruleTwo?.success && ruleTwo.data.rule === 3 ? upstreamProblems(sha, git, ruleTwo.data, problems) : [];
  problems.push(...coverageProblems(sha, git, record.skills ?? {}, !changed, ruleTwo?.success, upstream));
  if (changed && record.base && SHA.test(record.base)) {
    if (ruleTwo?.success) problems.push(...ruleTwoChangedProblems(dir, sha, git, ruleTwo.data, fingerprinter));
    // Rule 1, and any record that claims another rule but does not parse as it.
    else problems.push(...changedProblems(sha, record.base, git, record.changed_skills ?? [], record.probe?.commit ?? sha, fingerprinter));
    const base = baseProblems(dir, record.base, git, seen, fingerprinter);
    problems.push(...base.problems);
    notes.push(...base.notes);
  }
  problems.push(...sealedProblems(raw, sha, sealedAtHand));
  return verdict(problems, notes);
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

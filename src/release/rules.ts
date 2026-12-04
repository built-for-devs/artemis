// The rules a committed record must meet. Shared by `artemis verify`, isApproved and
// scripts/check.mjs, so a record that breaks the two-key rule fails the structural checks too.
import { BootstrapBaseSchema, isBootstrapBase, MIN_K, MIN_PROBE_VERSION, ReleaseRecordSchema, type ReleaseRecord } from "./schema.ts";

type Issues = { issues: { path: PropertyKey[]; message: string }[] };
const fieldProblems = (error: Issues): string[] => error.issues.map((i) => `record field ${i.path.map(String).join(".") || "(root)"}: ${i.message}`);

/**
 * Fingerprints and the probe that took them come together. A changed-only record and a bootstrap
 * base need both: verify can trust a comparison only with the probe named.
 */
function probeRuleProblems(r: { fingerprints?: unknown; probe?: { version: number } }, needed: string | null): string[] {
  const problems: string[] = [];
  if (needed && !r.fingerprints) problems.push(`${needed}, but the record has no fingerprints`);
  if (needed && !r.probe) problems.push(`${needed}, but the record names no probe`);
  if (!needed && r.fingerprints && !r.probe) problems.push("the record has fingerprints, but no probe");
  if (!needed && r.probe && !r.fingerprints) problems.push("the record names a probe, but no fingerprints");
  if (r.probe && r.probe.version < MIN_PROBE_VERSION) problems.push(`probe version ${r.probe.version} is below the minimum, ${MIN_PROBE_VERSION}`);
  return problems;
}

/** Every way a bootstrap base breaks the rules; empty when it holds. */
function bootstrapProblems(raw: unknown, fileSha?: string): string[] {
  const parsed = BootstrapBaseSchema.safeParse(raw);
  if (!parsed.success) return fieldProblems(parsed.error);
  const r = parsed.data;
  const problems: string[] = [];
  if (fileSha !== undefined && r.sha !== fileSha) problems.push(`record sha ${r.sha} does not match its file name ${fileSha}`);
  if (!r.approval.by.trim()) problems.push("bootstrap base has no name in approval.by");
  if (!r.reason.trim()) problems.push("bootstrap base has no reason");
  if (r.approval.sha !== r.sha) problems.push(`approval names sha ${r.approval.sha}, not the record's ${r.sha}`);
  problems.push(...probeRuleProblems(r, "it is a bootstrap base"));
  return problems;
}

/** Rules on which fields a scope carries, whether or not the record passed. */
function scopeProblems(r: ReleaseRecord): string[] {
  const problems: string[] = [];
  if (r.scope === "changed") {
    if (!r.base) problems.push('scope is "changed", but the record names no base');
    else if (r.base === r.sha) problems.push("the base is the record's own sha");
    if (!r.changed_skills) problems.push('scope is "changed", but the record has no changed_skills');
    if (!r.skill_trees) problems.push('scope is "changed", but the record has no skill_trees');
  } else if (r.changed_skills) {
    problems.push(`changed_skills is set, but the scope is ${JSON.stringify(r.scope)}, not "changed"`);
  }
  return problems;
}

/** The sealed results a passed record must hold: every case for a full release, exactly `run` for a changed-only one. */
function sealedProblems(r: ReleaseRecord): string[] {
  const problems: string[] = [];
  const sealed = Object.entries(r.sealed.cases);
  if (!r.sealed.passed) problems.push("passed, but the sealed cases failed");
  for (const [n, runs] of sealed) if (runs !== r.k) problems.push(`passed, but sealed case ${n} passed ${runs}/${r.k} runs`);
  if (r.scope === "changed") {
    const run = r.sealed.run ?? [];
    if (r.sealed.count === 0 || run.length === 0) problems.push("passed, but no sealed cases ran");
    if (new Set(run).size !== run.length) problems.push("sealed.run lists a case twice");
    const outside = run.filter((n) => n > r.sealed.count);
    if (outside.length) problems.push(`sealed.run names case(s) ${outside.join(", ")}, beyond the ${r.sealed.count} in the set`);
    const missing = run.filter((n) => !(String(n) in r.sealed.cases));
    if (missing.length) problems.push(`passed, but sealed case(s) ${missing.join(", ")} have no result`);
    const extra = sealed.map(([n]) => n).filter((n) => !run.includes(Number(n)));
    if (extra.length) problems.push(`sealed results for case(s) ${extra.join(", ")}, which sealed.run does not list`);
    return problems;
  }
  if (r.sealed.count === 0 || sealed.length !== r.sealed.count) problems.push(`passed, but the sealed results cover ${sealed.length} of ${r.sealed.count} cases`);
  const expected = Array.from({ length: r.sealed.count }, (_, i) => String(i + 1));
  const missing = expected.filter((n) => !(n in r.sealed.cases));
  if (missing.length) problems.push(`passed, but sealed case(s) ${missing.join(", ")} have no result`);
  return problems;
}

function passedProblems(r: ReleaseRecord): string[] {
  const problems: string[] = [];
  if (Array.isArray(r.scope)) problems.push(`passed, but the scope is ${r.scope.join(", ")}, not "all" or "changed"`);
  if (r.k < MIN_K) problems.push(`passed with k=${r.k}; a release needs k >= ${MIN_K}`);
  const skills = Object.entries(r.skills);
  if (r.scope === "changed") {
    const want = new Set(r.changed_skills ?? []);
    const missing = [...want].filter((n) => !(n in r.skills)).sort();
    const extra = skills.map(([n]) => n).filter((n) => !want.has(n)).sort();
    if (missing.length) problems.push(`passed, but changed skill(s) ${missing.join(", ")} have no results`);
    if (extra.length) problems.push(`results for ${extra.join(", ")}, which changed_skills does not list`);
  } else if (skills.length === 0) {
    problems.push("passed, but no skills were evaluated");
  }
  for (const [name, s] of skills) {
    if (!s.passed) problems.push(`passed, but skill ${name} failed`);
    const cases = Object.entries(s.cases);
    if (cases.length === 0) problems.push(`passed, but skill ${name} ran no cases`);
    for (const [id, n] of cases) if (n !== r.k) problems.push(`passed, but ${name} case ${id} passed ${n}/${r.k} runs`);
  }
  return [...problems, ...sealedProblems(r)];
}

/** Every way this record breaks the release rules; empty when it holds. `fileSha` is the sha its file name gives. */
export function recordProblems(raw: unknown, fileSha?: string): string[] {
  if (isBootstrapBase(raw)) return bootstrapProblems(raw, fileSha);
  const parsed = ReleaseRecordSchema.safeParse(raw);
  if (!parsed.success) return fieldProblems(parsed.error);
  const r = parsed.data;
  const problems: string[] = [];
  if (fileSha !== undefined && r.sha !== fileSha) problems.push(`record sha ${r.sha} does not match its file name ${fileSha}`);
  problems.push(...scopeProblems(r));
  problems.push(...probeRuleProblems(r, r.scope === "changed" ? 'scope is "changed"' : null));
  if (!r.configured_models) problems.push(`the record names no configured_models for its ${r.harness} run`);
  if (r.passed) problems.push(...passedProblems(r));
  if (r.approval) {
    if (!r.passed) problems.push("approved, but the check did not pass");
    if (!r.approval.by.trim()) problems.push("approval has no name in approval.by");
    if (r.approval.sha !== r.sha) problems.push(`approval names sha ${r.approval.sha}, not the record's ${r.sha}`);
  }
  return problems;
}

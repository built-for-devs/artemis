// The rules a committed record must meet. Shared by `artemis verify`, isApproved and
// scripts/check.mjs, so a record that breaks the two-key rule fails the structural checks too.
import { judgeRuns, judgeSealed } from "./judge.ts";
import { MIN_SEALED_SAMPLE } from "./sealed.ts";
import { BootstrapBaseSchema, isBootstrapBase, MIN_K, MIN_PROBE_VERSION, ReleaseRecordSchema, ruleOf, RuleTwoRecordSchema, type ReleaseRecord, type RuleTwoRecord } from "./schema.ts";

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

const listed = (names: readonly string[]): string => `${names.slice(0, 10).join(", ")}${names.length > 10 ? `, and ${names.length - 10} more` : ""}`;
const sameSet = (a: readonly string[], b: readonly string[]): boolean => [...a].sort().join() === [...b].sort().join();

/** Rules 2 and 3: which skills ran, which did not, and whether the lists agree with each other. */
function ruleTwoScope(r: RuleTwoRecord): string[] {
  const problems: string[] = [];
  const upstream = r.upstream_skills ?? [];
  const lists = { changed_skills: r.changed_skills ?? [], sample_skills: r.sample_skills ?? [], carried_over: r.carried_over, never_tested: r.never_tested, upstream_skills: upstream };
  for (const [name, list] of Object.entries(lists)) if (new Set(list).size !== list.length) problems.push(`${name} lists a skill twice`);
  const ran = Object.keys(r.skills);
  for (const name of ["carried_over", "never_tested"] as const) {
    const both = r[name].filter((s) => ran.includes(s));
    if (both.length) problems.push(`${name} names ${listed(both)}, which this release ran`);
    const up = r[name].filter((s) => upstream.includes(s));
    if (up.length) problems.push(`${name} names ${listed(up)}, which upstream_skills lists`);
  }
  if (r.rule === 3 && !r.upstream_skills) problems.push("a rule 3 record has no upstream_skills");
  if (r.rule === 2 && r.upstream_skills) problems.push("upstream_skills belongs only to rule 3");
  const ranUpstream = ran.filter((s) => upstream.includes(s));
  if (ranUpstream.length) problems.push(`upstream_skills names ${listed(ranUpstream)}, which this release ran; a rule 3 release never runs them`);
  if (r.scope === "changed") {
    if (!r.base) problems.push('scope is "changed", but the record names no base');
    else if (r.base === r.sha) problems.push("the base is the record's own sha");
    if (!r.changed_skills || !r.sample_skills || !r.shared_changes) problems.push('scope is "changed", but the record lacks changed_skills, sample_skills or shared_changes');
    if (!sameSet(ran, [...lists.changed_skills, ...lists.sample_skills])) problems.push("the skills with results are not exactly changed_skills and sample_skills");
    const twice = lists.changed_skills.filter((s) => lists.sample_skills.includes(s));
    if (twice.length) problems.push(`${listed(twice)} are in both changed_skills and sample_skills`);
    if (lists.sample_skills.length > 0 && (r.shared_changes ?? []).length === 0) problems.push("sample skills ran, but shared_changes is empty");
  } else {
    if (r.base || r.changed_skills || r.sample_skills || r.shared_changes) problems.push('base, changed_skills, sample_skills and shared_changes belong only to scope "changed"');
    if (r.scope === "all" && (r.carried_over.length || r.never_tested.length)) problems.push("a full release carries no skill over");
  }
  return problems;
}

/** Rule 2: every case's result worked out again from its runs. The `passed` flags must agree with it. */
function ruleTwoResults(r: RuleTwoRecord): string[] {
  const problems: string[] = [];
  const failed: string[] = [];
  for (const [name, s] of Object.entries(r.skills)) {
    let ok = Object.keys(s.cases).length > 0;
    if (!ok) failed.push(`skill ${name} ran no cases`);
    for (const [id, c] of Object.entries(s.cases)) {
      const j = judgeRuns(c.runs, c.safety);
      if (c.passed !== j.passed) problems.push(`${name} case ${id} says passed: ${c.passed}, but its runs say ${j.passed}`);
      failed.push(...j.problems.map((p) => `${name} case ${id} ${p}`));
      ok &&= j.passed;
    }
    if (s.passed !== ok) problems.push(`skill ${name} says passed: ${s.passed}, but its cases say ${ok}`);
  }
  let sealedOk = Object.keys(r.sealed.cases).length > 0;
  if (!sealedOk) failed.push("no sealed cases ran");
  for (const [n, c] of Object.entries(r.sealed.cases)) {
    const j = judgeSealed(c.runs, c.safety);
    if (c.passed !== j.passed) problems.push(`sealed case ${n} says passed: ${c.passed}, but its runs say ${j.passed}`);
    failed.push(...j.problems.map((p) => `sealed case ${n} ${p}`));
    sealedOk &&= j.passed;
  }
  if (r.sealed.passed !== sealedOk) problems.push(`the sealed cases say passed: ${r.sealed.passed}, but their runs say ${sealedOk}`);
  if (r.passed) problems.push(...failed.map((p) => `passed, but ${p}`));
  else if (failed.length === 0) problems.push("the record says it failed, but every case passed");
  return problems;
}

/** Rule 2: the sealed cases that must have a result. */
function ruleTwoSealed(r: RuleTwoRecord): string[] {
  const problems: string[] = [];
  const want = r.scope === "changed" ? (r.sealed.run ?? []) : Array.from({ length: r.sealed.count }, (_, i) => i + 1);
  if (new Set(want).size !== want.length) problems.push("sealed.run lists a case twice");
  if (want.some((n) => n > r.sealed.count)) problems.push(`sealed.run names a case beyond the ${r.sealed.count} in the set`);
  if (!sameSet(want.map(String), Object.keys(r.sealed.cases))) problems.push("the sealed results are not exactly the cases that had to run");
  if (r.scope === "changed" && (r.sealed.sample ?? 0) < MIN_SEALED_SAMPLE) problems.push(`the sealed sample is ${r.sealed.sample ?? 0}; it must be at least ${MIN_SEALED_SAMPLE}`);
  if (r.scope !== "changed" && (r.sealed.run || r.sealed.sample !== undefined)) problems.push('sealed.run and sealed.sample belong only to scope "changed"');
  return problems;
}

function ruleTwoProblems(raw: unknown, fileSha?: string): string[] {
  const parsed = RuleTwoRecordSchema.safeParse(raw);
  if (!parsed.success) return fieldProblems(parsed.error);
  const r = parsed.data;
  const problems: string[] = [];
  if (fileSha !== undefined && r.sha !== fileSha) problems.push(`record sha ${r.sha} does not match its file name ${fileSha}`);
  problems.push(...ruleTwoScope(r), ...probeRuleProblems(r, r.scope === "changed" ? 'scope is "changed"' : null), ...ruleTwoResults(r), ...ruleTwoSealed(r));
  if (r.passed && Array.isArray(r.scope)) problems.push(`passed, but the scope is ${r.scope.join(", ")}, not "all" or "changed"`);
  return [...problems, ...approvalProblems(r)];
}

function approvalProblems(r: { sha: string; passed: boolean; approval: ReleaseRecord["approval"] }): string[] {
  if (!r.approval) return [];
  const problems: string[] = [];
  if (!r.passed) problems.push("approved, but the check did not pass");
  if (!r.approval.by.trim()) problems.push("approval has no name in approval.by");
  if (r.approval.sha !== r.sha) problems.push(`approval names sha ${r.approval.sha}, not the record's ${r.sha}`);
  return problems;
}

/** Every way this record breaks the release rules; empty when it holds. `fileSha` is the sha its file name gives. */
export function recordProblems(raw: unknown, fileSha?: string): string[] {
  if (isBootstrapBase(raw)) return bootstrapProblems(raw, fileSha);
  // Anything that claims a rule is held to it; only a record with no `rule` at all is rule 1.
  if (ruleOf(raw) !== 1 || (typeof raw === "object" && raw !== null && "rule" in raw)) return ruleTwoProblems(raw, fileSha);
  const parsed = ReleaseRecordSchema.safeParse(raw);
  if (!parsed.success) return fieldProblems(parsed.error);
  const r = parsed.data;
  const problems: string[] = [];
  if (fileSha !== undefined && r.sha !== fileSha) problems.push(`record sha ${r.sha} does not match its file name ${fileSha}`);
  problems.push(...scopeProblems(r));
  problems.push(...probeRuleProblems(r, r.scope === "changed" ? 'scope is "changed"' : null));
  if (!r.configured_models) problems.push(`the record names no configured_models for its ${r.harness} run`);
  if (r.passed) problems.push(...passedProblems(r));
  return [...problems, ...approvalProblems(r)];
}

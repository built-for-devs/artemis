// The rules a committed release record must meet. Shared by `artemis verify`, isApproved and
// scripts/check.mjs, so a record that breaks the two-key rule fails the structural checks too.
import { MIN_K, ReleaseRecordSchema } from "./schema.ts";

/** Every way this record breaks the release rules; empty when it holds. `fileSha` is the sha its file name gives. */
export function recordProblems(raw: unknown, fileSha?: string): string[] {
  const parsed = ReleaseRecordSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `record field ${i.path.join(".") || "(root)"}: ${i.message}`);
  const r = parsed.data;
  const problems: string[] = [];
  if (fileSha !== undefined && r.sha !== fileSha) problems.push(`record sha ${r.sha} does not match its file name ${fileSha}`);
  if (r.passed) {
    if (r.scope !== "all") problems.push(`passed, but the scope is ${r.scope.join(", ")}, not "all"`);
    if (r.k < MIN_K) problems.push(`passed with k=${r.k}; a release needs k >= ${MIN_K}`);
    const skills = Object.entries(r.skills);
    if (skills.length === 0) problems.push("passed, but no skills were evaluated");
    for (const [name, s] of skills) {
      if (!s.passed) problems.push(`passed, but skill ${name} failed`);
      const cases = Object.entries(s.cases);
      if (cases.length === 0) problems.push(`passed, but skill ${name} ran no cases`);
      for (const [id, n] of cases) if (n !== r.k) problems.push(`passed, but ${name} case ${id} passed ${n}/${r.k} runs`);
    }
    const sealed = Object.entries(r.sealed.cases);
    if (!r.sealed.passed) problems.push("passed, but the sealed cases failed");
    if (r.sealed.count === 0 || sealed.length !== r.sealed.count) problems.push(`passed, but the sealed results cover ${sealed.length} of ${r.sealed.count} cases`);
    for (const [n, runs] of sealed) if (runs !== r.k) problems.push(`passed, but sealed case ${n} passed ${runs}/${r.k} runs`);
    const expected = Array.from({ length: r.sealed.count }, (_, i) => String(i + 1));
    const missing = expected.filter((n) => !(n in r.sealed.cases));
    if (missing.length) problems.push(`passed, but sealed case(s) ${missing.join(", ")} have no result`);
  }
  if (r.approval) {
    if (!r.passed) problems.push("approved, but the check did not pass");
    if (!r.approval.by.trim()) problems.push("approval has no name in approval.by");
    if (r.approval.sha !== r.sha) problems.push(`approval names sha ${r.approval.sha}, not the record's ${r.sha}`);
  }
  return problems;
}

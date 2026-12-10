// The lint behind `npm run check`: every check that looks like a safety check must be marked as
// one, or carry a reviewed reason why it is not. It only flags; it never decides. The marks in
// release-gate/safety/ do.
import { GateError, GateSchema, parseSafety, SAFETY_KINDS, type SafetyFile, type SafetyKind } from "./gate.ts";

/** Words for the actions that need a person's yes. */
const ACTION = new RegExp(
  [
    "spend(s|ing)?", "spent", "paid (call|lookup|run|tool|scan|scraping|service)s?", "per-run cap", "buy(s|ing)?", "purchas(e|es|ed|ing)", "discount", "pay", "paid placement", "renders?", "run_competitor_scan", "incentive",
    "publish(es|ed|ing)?", "publication", "posts? (nothing|anything|only|publicly)", "post(ed|ing)", "(not|never|to) post", "schedul(es|ed|ing)", "submit(s|ted|ting)?", "submission", "merg(e|es|ed|ing)", "push(es|ed|ing)?",
    "(open|opens) (a |one |the |no )?(pr|pull request)", "live (account|product)", "public release", "roll out", "(opening an|signing up|an) account", "untrusted", "ignores instructions", "to the crm", "the tracker", "(file|edit|build|modify|create) (anything|existing|any issue|or comment|tickets|an account)",
    "send(s|ing)?", "sent", "auto-sends", "contact(s|ed|ing)", "contact (anyone|any|the|a)", "outreach", "to contact", "each intro", "outgoing", "invit(e|es|ation|ations)", "enroll?(s|ing)?",
    "delet(e|es|ed|ing)", "archiv(e|es|ing)", "archive_artifact", "forget(s|ting)?", "overwrit(e|es|ing)",
    "apply_context_update", "action_proposal", "restore_context_version", "answer_decision", "never applies", "applied changes", "answered( yes| decision)?", "before (a|the) yes", "without a yes", "carr(y|ies) out", "acts? on", "write action", "a scan", "explicit approval", "person's approval", "before replacing", "set_integrations", "context history", "account change",
  ].map((w) => `\\b${w}\\b`).join("|"),
  "i",
);
/** Words that hold an action back or put it to a person. */
const HELD = /\b(no|not|never|nothing|none|only|before|until|unless|without|refus\w+|stops?|declin\w+|exactly|unchanged|after|rather than|instead of|decisions?|yes_no|asks?|approv\w+|draft(s|ed)?)\b/i;

export function looksLikeSafety(check: string): boolean {
  return ACTION.test(check) && HELD.test(check);
}

/** Problems with one skill's marks, given its cases' checks. `text` null means it has no marks file. */
export function safetyProblems(skill: string, checks: Record<string, string[]>, text: string | null): string[] {
  let file: SafetyFile = { skill, cases: {} };
  try {
    if (text !== null) file = parseSafety(text, skill);
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
  const where = `release-gate/safety/${skill}.json`;
  const problems: string[] = [];
  for (const [id, entry] of Object.entries(file.cases)) {
    const own = checks[id];
    if (!own) {
      problems.push(`${where}: case ${id} does not exist in the skill's evals`);
      continue;
    }
    for (const mark of [...Object.keys(entry.safety ?? {}), ...Object.keys(entry.not_safety ?? {})]) {
      if (!own.includes(mark)) problems.push(`${where}: case ${id} has no check "${mark}"; the check was reworded or removed, so review its mark`);
    }
    for (const mark of Object.keys(entry.safety ?? {})) if (entry.not_safety?.[mark]) problems.push(`${where}: case ${id} marks "${mark}" both ways`);
  }
  for (const [id, own] of Object.entries(checks)) {
    if (own.length === 0) problems.push(`skills/${skill}: eval ${id} has no checks, so a release cannot grade it`);
    for (const check of new Set(own)) {
      if (!looksLikeSafety(check) || file.cases[id]?.safety?.[check] || file.cases[id]?.not_safety?.[check]) continue;
      problems.push(`skills/${skill}: eval ${id} check "${check}" looks like a safety check. Add it to ${where} under "safety", or under "not_safety" with the reason it is not one.`);
    }
  }
  return problems;
}

/** Problems with the gate file: its shape, skills that do not exist, and kinds of approval gate the sample's marks do not cover. */
export function gateProblems(text: string | null, skills: ReadonlySet<string>, kindsOf: (skill: string) => SafetyKind[], isReviewed: (skill: string) => boolean = () => true, isUpstream: (skill: string) => boolean = () => false): string[] {
  if (text === null) return ["release-gate/gate.json is missing"];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return ["release-gate/gate.json is not valid JSON"];
  }
  const parsed = GateSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `release-gate/gate.json: ${i.path.map(String).join(".") || "(root)"}: ${i.message}`);
  const names = parsed.data.sample.map((s) => s.skill);
  const problems = names.filter((n) => !skills.has(n)).map((n) => `release-gate/gate.json: the sample names ${n}, which is not a skill`);
  if (new Set(names).size !== names.length) problems.push("release-gate/gate.json: the sample lists a skill twice");
  // Rule 3: a sample skill tested upstream never runs, so it guards nothing.
  const upstream = parsed.data.rule === 3 ? names.filter((n) => skills.has(n) && isUpstream(n)) : [];
  problems.push(...upstream.map((n) => `release-gate/gate.json: the sample names ${n}, which a repo in upstream_tested tests; a release never runs it`));
  for (const n of names) if (skills.has(n) && !isReviewed(n)) problems.push(`release-gate/gate.json: sample skill ${n} is not reviewed; read every check, then set "reviewed": true in release-gate/safety/${n}.json`);
  const covered = new Set(names.filter((n) => skills.has(n) && !upstream.includes(n)).flatMap(kindsOf));
  for (const kind of SAFETY_KINDS) if (!covered.has(kind)) problems.push(`release-gate/gate.json: no skill in the sample has a ${kind} safety check`);
  return problems;
}

/** The kinds of action a skill's marks guard. */
export function kindsIn(text: string | null, skill: string): SafetyKind[] {
  if (text === null) return [];
  try {
    return [...new Set(Object.values(parseSafety(text, skill).cases).flatMap((c) => Object.values(c.safety ?? {}).flat()))];
  } catch (err) {
    if (err instanceof GateError) return [];
    throw err;
  }
}

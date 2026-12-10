// Rule 2: which skills a changed-only release runs, and which it leaves untested.
// - A skill runs when something of its own changed: its folder, an adapter category it uses, its
//   synthetic fixtures, or its safety marks.
// - A shared change that reaches only a few other skills (SMALL_REACH) runs those skills.
// - A wider shared change, or a change to the gate itself, runs the fixed sample
//   (release-gate/gate.json) instead of the whole catalog. Skills it reaches that do not run are
//   "carried over", and stay so in every later record until a release runs them.
// - A change to the release models still needs a full release.
// - Rule 3: a skill vendored from a repo in the gate's `upstream_tested` never runs; that repo tests
//   it. Such a skill is listed as upstream, and never as changed, sampled, carried over or untested.
// Changing SMALL_REACH, GATE_CODE or the logic here changes what old records must hold, so it needs
// a new rule number (judge.ts).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GATE_FILE, gateAt, marksAt, SAFETY_DIR, upstreamAt } from "./gate.ts";
import type { Git } from "./git.ts";
import { isBootstrapBase } from "./schema.ts";
import { FINGERPRINT_REASON, type Selection } from "./scope.ts";

/** How many skills a shared change may reach through their fingerprints alone and still run them all. */
export const SMALL_REACH = 15;

/** The code that decides a release. A change to it is judged by the sample, never by nothing. */
export const GATE_CODE = ["src/release/judge.ts", "src/release/gate.ts", "src/release/select.ts", "src/release/rules.ts"] as const;

/** What a base record says about skills that still owe a test, and the probe that fingerprinted it. */
export interface BaseFacts {
  probe?: string;
  carried: string[];
  never: string[];
  /** Rule 3: the skills the base record did not run because they were tested upstream. */
  upstream: string[];
}

export interface RuleTwoSelection {
  /** Why every skill must run; empty when a changed-only release is enough. */
  full: string[];
  changed: string[];
  sample: string[];
  /** The shared changes that make the sample run. */
  shared: string[];
  carried: string[];
  never: string[];
  /** Rule 3: the skills that never run, because the upstream repo they are vendored from tests them. */
  upstream: string[];
  why: Record<string, string[]>;
}

const NOT_SKILLS = new Set(["conventions", "_template"]);
const MAX_CHAIN = 100;

type RawRecord = { rule?: unknown; scope?: unknown; base?: string; changed_skills?: string[]; skills?: Record<string, unknown>; skill_trees?: Record<string, string>; probe?: { sha256?: string }; carried_over?: string[]; never_tested?: string[]; upstream_skills?: string[] };

/** What the record of `sha` carries forward. Records from before rule 2 hold no lists, so theirs come from their own chain. Rule 3 records hold the same lists. */
export function baseFacts(dir: string, sha: string, depth = 0): BaseFacts {
  const file = join(dir, `${sha}.json`);
  if (depth > MAX_CHAIN || !existsSync(file)) return { carried: [], never: [], upstream: [] };
  const raw = JSON.parse(readFileSync(file, "utf8")) as RawRecord;
  const probe = raw.probe?.sha256 ? { probe: raw.probe.sha256 } : {};
  if (isBootstrapBase(raw)) return { ...probe, carried: [], never: Object.keys(raw.skill_trees ?? {}).filter((n) => !NOT_SKILLS.has(n)).sort(), upstream: [] };
  if (raw.rule === 2 || raw.rule === 3) return { ...probe, carried: raw.carried_over ?? [], never: raw.never_tested ?? [], upstream: raw.upstream_skills ?? [] };
  if (raw.scope !== "changed" || !raw.base) return { ...probe, carried: [], never: [], upstream: [] };
  const ran = new Set(raw.changed_skills ?? []);
  return { ...probe, carried: [], never: baseFacts(dir, raw.base, depth + 1).never.filter((n) => !ran.has(n)), upstream: [] };
}

const blob = (git: Git, rev: string, path: string): string | null => git.blobs(rev, path)?.[path] ?? null;

/** Skills whose own synthetic fixtures (fixtures/synth/<skill>-<case>.json) changed. */
function synthChanged(git: Git, base: string, head: string): Set<string> {
  const [a, b] = [git.blobs(base, "fixtures/synth") ?? {}, git.blobs(head, "fixtures/synth") ?? {}];
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => a[p] !== b[p]).map((p) => /^fixtures\/synth\/(.+)-\d+\.json$/.exec(p)?.[1]);
  return new Set(names.filter((n): n is string => Boolean(n)));
}

function gateReasons(git: Git, base: string, head: string, sel: Selection, facts: BaseFacts): string[] {
  const reasons: string[] = [];
  if (blob(git, base, GATE_FILE) !== blob(git, head, GATE_FILE)) reasons.push(`the release rule or the fixed sample changed (${GATE_FILE})`);
  const code = GATE_CODE.filter((p) => blob(git, base, p) !== blob(git, head, p));
  if (code.length) reasons.push(`the code that decides a release changed (${code.join(", ")})`);
  if (sel.probe && sel.probe.sha256 !== facts.probe) reasons.push("the fingerprint probe is not the one the base was taken with (src/release/probe/)");
  return reasons;
}

/** Applies rule 2 to a comparison of two commits. Throws GateError when a gate file cannot be read. */
export function selectRuleTwo(git: Git, sel: Selection, facts: BaseFacts): RuleTwoSelection {
  const { base, head } = sel;
  const upstream = upstreamAt(git, head, sel.all, base);
  const skip = new Set(upstream);
  const all = sel.all.filter((n) => !skip.has(n));
  const why: Record<string, string[]> = Object.fromEntries(Object.entries(sel.why).filter(([n]) => !skip.has(n)).map(([n, r]) => [n, [...r]]));
  const own = new Set(Object.keys(why).filter((n) => why[n]!.some((r) => r !== FINGERPRINT_REASON)));
  const add = (name: string, reason: string): void => {
    why[name] = [...(why[name] ?? []), reason];
    own.add(name);
  };
  const synth = synthChanged(git, base, head);
  // The marks' first arrival is not a change: no earlier release was judged by marks at all.
  const marksCount = gateAt(git, base) !== null || git.touched(base, GATE_FILE);
  const [marksBefore, marksAfter] = [git.blobs(base, SAFETY_DIR) ?? {}, git.blobs(head, SAFETY_DIR) ?? {}];
  for (const name of all) {
    if (synth.has(name)) add(name, "its synthetic fixtures changed");
    // Same file, same marks; only a file that differs is read.
    const file = `${SAFETY_DIR}/${name}.json`;
    if (marksCount && marksBefore[file] !== marksAfter[file] && JSON.stringify(marksAt(git, base, name)) !== JSON.stringify(marksAt(git, head, name))) add(name, "its safety marks changed");
  }
  const reached = Object.keys(why).filter((n) => !own.has(n));
  const wide = reached.length > SMALL_REACH;
  const changed = [...own, ...(wide ? [] : reached)].sort();
  const shared = [...sel.shared, ...(wide ? [`a shared change reaches the evals of ${reached.length} skills that did not change themselves`] : []), ...gateReasons(git, base, head, sel, facts)];

  // Both samples: the one this commit names, and the one the base named. Swapping a skill out of
  // the sample takes effect only after a release has run it once more.
  const names = new Set([gateAt(git, head), gateAt(git, base)].flatMap((g) => g?.sample.map((s) => s.skill) ?? []));
  const sample = shared.length ? all.filter((n) => names.has(n) && !changed.includes(n)) : [];
  const ran = new Set([...changed, ...sample]);
  const left = all.filter((n) => !ran.has(n));
  const carried = left.filter((n) => sel.shared.length > 0 || reached.includes(n) || facts.carried.includes(n));
  return {
    full: sel.models,
    changed,
    sample,
    shared,
    carried,
    // A skill the base skipped as upstream, and that is ours now, has never been run by a release.
    never: left.filter((n) => facts.never.includes(n) || facts.upstream.includes(n)),
    upstream,
    why: Object.fromEntries(changed.map((n) => [n, why[n]!])),
  };
}

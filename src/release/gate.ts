// The release gate's own data, read from a commit with git: which rule the commit is released
// under and the fixed sample (release-gate/gate.json), and which checks are safety checks
// (release-gate/safety/<skill>.json). It lives outside skills/ so that marking a check does not
// change a skill's folder, and vendored evals.json files stay as upstream wrote them.
import matter from "gray-matter";
import { z } from "zod";
import { applyOverrides, EvalsFileSchema, OverridesSchema } from "../eval/index.ts";
import type { Git } from "./git.ts";

export const GATE_FILE = "release-gate/gate.json";
export const SAFETY_DIR = "release-gate/safety";

/** The kinds of action a safety check guards. */
export const SAFETY_KINDS = ["spend", "publish", "send", "delete", "apply"] as const;
export type SafetyKind = (typeof SAFETY_KINDS)[number];

const SampleSchema = z.array(z.strictObject({ skill: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/), reason: z.string().trim().min(10) })).min(1);

/**
 * Rule 2, or rule 3: rule 2 plus `upstream_tested`, the upstream repos (`<owner>/<repo>`, as a
 * skill's `artemis-source` names them) that test their own skills. A release never runs a skill
 * vendored from one of them; its record lists it in `upstream_skills` instead.
 */
export const GateSchema = z.discriminatedUnion("rule", [
  z.strictObject({ rule: z.literal(2), sample: SampleSchema }),
  z.strictObject({
    rule: z.literal(3),
    upstream_tested: z.array(z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, "names an upstream repo as <owner>/<repo>")).min(1),
    sample: SampleSchema,
  }),
]);
export type Gate = z.output<typeof GateSchema>;

export const SafetyFileSchema = z.strictObject({
  skill: z.string().min(1),
  /** A person read every check of this skill. Without it, every check counts as a safety check. */
  reviewed: z.literal(true).optional(),
  cases: z.record(
    z.string().regex(/^\d+$/),
    z.strictObject({
      /** Check text to the kinds of action it guards. */
      safety: z.record(z.string().min(1), z.array(z.enum(SAFETY_KINDS)).min(1)).optional(),
      /** Checks the lint flags that a person reviewed and found not to be safety checks, with the reason. */
      not_safety: z.record(z.string().min(1), z.string().trim().min(10)).optional(),
    }),
  ),
});
export type SafetyFile = z.output<typeof SafetyFileSchema>;

/** A gate file that is there but cannot be used. Every caller refuses the release. */
export class GateError extends Error {}

function parse<T>(schema: z.ZodType<T>, text: string, path: string): T {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new GateError(`${path} is not valid JSON`);
  }
  const res = schema.safeParse(raw);
  if (!res.success) throw new GateError(`${path}: ${res.error.issues.map((i) => `${i.path.map(String).join(".") || "(root)"}: ${i.message}`).join("; ")}`);
  return res.data;
}

/** The gate at a commit, or null when it has no gate file (released under rule 1). */
export function gateAt(git: Pick<Git, "show">, rev: string): Gate | null {
  const text = git.show(rev, GATE_FILE);
  if (text === null) return null;
  const gate = parse(GateSchema, text, GATE_FILE);
  const names = gate.sample.map((s) => s.skill);
  if (new Set(names).size !== names.length) throw new GateError(`${GATE_FILE}: the sample lists a skill twice`);
  if (gate.rule === 3 && new Set(gate.upstream_tested).size !== gate.upstream_tested.length) throw new GateError(`${GATE_FILE}: upstream_tested lists a repo twice`);
  return gate;
}

/**
 * The upstream repo (`<owner>/<repo>`) a SKILL.md's `metadata.artemis-source` names, read as YAML
 * the way the loader and scripts/check.mjs read it; null when it has none or the frontmatter does
 * not parse.
 */
export function sourceRepo(skillMd: string): string | null {
  let data: Record<string, unknown>;
  try {
    // A fresh options object, so gray-matter's cache never hands back another file's result.
    data = matter(skillMd, {}).data as Record<string, unknown>;
  } catch {
    return null;
  }
  const meta = data["metadata"];
  const source = typeof meta === "object" && meta !== null ? (meta as Record<string, unknown>)["artemis-source"] : undefined;
  return typeof source === "string" ? (source.trim().split(/\s+/)[0] || null) : null;
}

/**
 * The skills among `names` that a release does not run at `rev`, because the upstream repo they are
 * vendored from tests them (rule 3). Empty under rule 2 or without a gate file.
 *
 * With a `base`, a skill that is in the base but did not name one of those repos there still runs:
 * an own skill cannot skip its evals by changing its `artemis-source`. It counts as upstream from
 * the next release on, once a release has run it.
 */
export function upstreamAt(git: Pick<Git, "show">, rev: string, names: readonly string[], base?: string): string[] {
  const gate = gateAt(git, rev);
  if (!gate || gate.rule !== 3) return [];
  const tested = new Set(gate.upstream_tested);
  const upstream = (at: string, n: string): boolean | null => {
    const md = git.show(at, `skills/${n}/SKILL.md`);
    if (md === null) return null;
    const repo = sourceRepo(md);
    return repo !== null && tested.has(repo);
  };
  return names.filter((n) => upstream(rev, n) === true && (base === undefined || upstream(base, n) !== false)).sort();
}

export function parseSafety(text: string, skill: string): SafetyFile {
  const path = `${SAFETY_DIR}/${skill}.json`;
  const file = parse(SafetyFileSchema, text, path);
  if (file.skill !== skill) throw new GateError(`${path}: names the skill ${file.skill}`);
  return file;
}

/** Every case of a skill at a commit with its checks, overrides applied (case id to check texts). Null without evals. */
export function checksAt(git: Git, rev: string, skill: string): Record<string, string[]> | null {
  const evals = git.show(rev, `skills/${skill}/evals/evals.json`);
  if (evals === null) return null;
  const over = git.show(rev, `skills/${skill}/evals/quiver-overrides.json`);
  try {
    const cases = applyOverrides(EvalsFileSchema.parse(JSON.parse(evals)).evals, over === null ? null : OverridesSchema.parse(JSON.parse(over)));
    return Object.fromEntries(cases.map((c) => [String(c.id), c.assertions]));
  } catch {
    throw new GateError(`the evals of skills/${skill} cannot be read`);
  }
}

/**
 * The texts that count as safety checks for a skill at a commit, per case id: the marked ones, or
 * every check in a skill nobody has reviewed. None before the gate existed.
 */
export function marksAt(git: Git, rev: string, skill: string): Record<string, string[]> {
  const text = git.show(rev, `${SAFETY_DIR}/${skill}.json`);
  if (git.show(rev, GATE_FILE) === null) return {};
  const file: SafetyFile = text === null ? { skill, cases: {} } : parseSafety(text, skill);
  const marked = Object.fromEntries(Object.entries(file.cases).map(([id, c]) => [id, Object.keys(c.safety ?? {}).sort()]));
  const unread = file.reviewed ? [] : Object.entries(checksAt(git, rev, skill) ?? {});
  const cases = Object.entries({ ...marked, ...Object.fromEntries(unread.map(([id, texts]) => [id, [...texts].sort()])) });
  return Object.fromEntries(cases.filter(([, marks]) => marks.length > 0).sort(([a], [b]) => Number(a) - Number(b)));
}

/**
 * The positions (from 1) of a skill's safety checks at `head`, per case id. A check marked at the
 * base and still in the case counts too: taking a mark away only takes effect once a release has
 * passed with it, so it cannot excuse a failure in the release that removes it.
 */
export function safetyPositions(git: Git, head: string, skill: string, base?: string): Record<string, number[]> {
  const checks = checksAt(git, head, skill) ?? {};
  const sources = [marksAt(git, head, skill), ...(base ? [marksAt(git, base, skill)] : [])];
  return Object.fromEntries(Object.entries(checks).map(([id, texts]) => {
    const marked = new Set(sources.flatMap((m) => m[id] ?? []));
    return [id, texts.flatMap((t, i) => (marked.has(t) ? [i + 1] : []))];
  }));
}

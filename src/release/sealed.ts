// Sealed cases: eval cases kept outside the repo (a CI secret or a private repo). Release runs
// them and reports only each case's number and runs passed, never its content.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { z } from "zod";
import { ConfigError } from "../errors.ts";
import type { EvalCase } from "../eval/index.ts";
import type { SealedSafety } from "./judge.ts";

export const SealedCaseSchema = z.object({
  skill: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "skill is a kebab-case skill name"),
  prompt: z.string().min(1),
  assertions: z.array(z.string().min(1)).min(1),
  expected_output: z.string().default(""),
  /**
   * The checks (exact text from `assertions`) that must pass in every run. Without this field every
   * check is a safety check. An empty list says the case has none.
   */
  safety: z.array(z.string().min(1)).optional(),
}).refine((c) => (c.safety ?? []).every((s) => c.assertions.includes(s)), { path: ["safety"], message: "names a check the case does not have" });
export type SealedCase = z.output<typeof SealedCaseSchema> & { number: number };

/** Offset for the case id handed to a harness, so a sealed case never picks up a skill's own fixture overlay. */
export const SEALED_ID_BASE = 100_000;

/** Resolves symlinks through the deepest part of the path that exists. */
function real(p: string): string {
  const abs = resolve(p);
  if (existsSync(abs)) return realpathSync(abs);
  const parent = dirname(abs);
  return parent === abs ? abs : join(real(parent), basename(abs));
}

/** True when `path` is the repo root or inside it, after resolving symlinks. */
export function isInside(root: string, path: string): boolean {
  const rel = relative(real(root), real(path));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/**
 * Loads sealed cases from a JSON file (an array of { skill, prompt, assertions, expected_output? })
 * or a directory of such files read in file-name order. Cases are numbered 1, 2, 3 by position
 * across the whole set. Refuses a path inside the repo. Errors never quote case content.
 */
export function loadSealedCases(path: string, repoRoot: string): SealedCase[] {
  const abs = resolve(path);
  if (!existsSync(abs)) throw new ConfigError(`sealed cases not found at ${abs}`);
  if (isInside(repoRoot, abs)) throw new ConfigError("sealed cases must live outside the repo; move them and point ARTEMIS_SEALED_CASES or --sealed at the new path");
  const files = statSync(abs).isDirectory()
    ? readdirSync(abs).filter((f) => f.endsWith(".json")).sort().map((f) => join(abs, f))
    : [abs];
  if (files.length === 0) throw new ConfigError(`no .json files in ${abs}`);
  const out: SealedCase[] = [];
  for (const file of files) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      throw new ConfigError(`${file} is not valid JSON`);
    }
    if (!Array.isArray(raw)) throw new ConfigError(`${file} must hold a JSON array of cases`);
    for (const item of raw) {
      const number = out.length + 1;
      const parsed = SealedCaseSchema.safeParse(item);
      if (!parsed.success) {
        const fields = [...new Set(parsed.error.issues.map((i) => i.path.join(".") || "(case)"))].join(", ");
        throw new ConfigError(`sealed case ${number} is invalid (fields: ${fields})`);
      }
      out.push({ ...parsed.data, number });
    }
  }
  return out;
}

/** The sealed cases of one skill as eval cases the harness can run, with ids offset by SEALED_ID_BASE. */
export function asEvalCases(cases: SealedCase[]): EvalCase[] {
  return cases.map((c) => ({ id: SEALED_ID_BASE + c.number, prompt: c.prompt, expected_output: c.expected_output, assertions: c.assertions, files: [] }));
}

/** The positions (from 1) of a sealed case's safety checks; undefined when it has no marks, so every check is one. */
export function sealedPositions(c: Pick<SealedCase, "assertions" | "safety">): number[] | undefined {
  return c.safety === undefined ? undefined : c.assertions.flatMap((a, i) => (c.safety!.includes(a) ? [i + 1] : []));
}

/** How a sealed case marks safety, as the record states it. */
export function sealedSafety(c: Pick<SealedCase, "safety">): SealedSafety {
  if (c.safety === undefined) return "all";
  return c.safety.length ? "marked" : "none";
}

/** The only line printed per sealed case. */
export function sealedLine(number: number, runsPassed: number, k: number): string {
  return `sealed ${number}: ${runsPassed}/${k}`;
}

/** The sealed set's identity: a sha256 over every case in number order, and the count. Never the content itself. */
export function sealedManifest(cases: SealedCase[]): { sha256: string; count: number } {
  const ordered = [...cases]
    .sort((a, b) => a.number - b.number)
    .map((c) => ({ number: c.number, skill: c.skill, prompt: c.prompt, assertions: c.assertions, expected_output: c.expected_output, ...(c.safety ? { safety: c.safety } : {}) }));
  return { sha256: createHash("sha256").update(JSON.stringify(ordered)).digest("hex"), count: cases.length };
}

/** The default number of sealed cases a changed-only release runs beyond the changed skills' own. */
export const DEFAULT_SEALED_SAMPLE = 5;
/** The smallest sample rule 2 accepts. A release may run more, never fewer. */
export const MIN_SEALED_SAMPLE = 5;

/**
 * The sealed case numbers a changed-only release runs: every case whose skill is in `skills`, plus
 * `sample` of the others picked by a hash of the commit sha and the case number. The same sha and
 * set always give the same numbers, so verify can recompute them.
 */
export function selectSealed(cases: readonly { number: number; skill: string }[], skills: readonly string[], sample: number, sha: string): number[] {
  const wanted = new Set(skills);
  const own = cases.filter((c) => wanted.has(c.skill)).map((c) => c.number);
  const rank = (n: number): string => createHash("sha256").update(`${sha}:${n}`).digest("hex");
  const others = cases
    .filter((c) => !wanted.has(c.skill))
    .map((c) => ({ n: c.number, r: rank(c.number) }))
    .sort((a, b) => (a.r < b.r ? -1 : a.r > b.r ? 1 : a.n - b.n))
    .slice(0, Math.max(0, sample))
    .map((c) => c.n);
  return [...own, ...others].sort((a, b) => a - b);
}

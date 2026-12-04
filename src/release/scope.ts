// Which skills a release must run. A changed-only release runs the skills affected since an
// approved base:
// - skills whose folder changed, or that are new;
// - skills that use an adapter that changed;
// - skills whose eval fingerprint changed: what their evals send before any model answers (the
//   system prompt with the conventions, the tool definitions, the case prompts, the grader's
//   prompt, the model ids) and the fixture data they read. See fingerprint-probe.ts.
// Code that acts after the prompts are built is invisible to the fingerprint, so a change to it
// runs every skill (a full release). When a commit cannot be fingerprinted, the coarser path rule
// applies instead and the plan says so.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ConfigError } from "../errors.ts";
import type { Fingerprinter } from "./fingerprint.ts";
import type { Git } from "./git.ts";
import { recordProblems } from "./rules.ts";
import { isBootstrapBase } from "./schema.ts";

/**
 * Code that changes eval results after the prompts are built. The fingerprint cannot see it, so
 * any change here runs every skill. A path ending in "/" is a folder; any other path also matches
 * files that start with it. Markdown never counts.
 */
export const AFTER_PROMPT_CODE: readonly { path: string; why: string }[] = [
  // Feeds tool results back to the model, counts turns and stops on finish.
  { path: "src/runner/loop.ts", why: "the agent loop" },
  // Runs each tool call: parses finish, truncates results, serves read_skill_file and load_adapter.
  { path: "src/runner/tools.ts", why: "the tool runner" },
  // The turn limit, what the grader sees of the run, grade parsing and pass/fail.
  { path: "src/eval/outcome.ts", why: "grading and pass/fail" },
  // Reads the JSON out of the grader's reply.
  { path: "src/util/json.ts", why: "reading the grader's reply" },
  // Retries and spend caps around every model call.
  { path: "src/gateway/index.ts", why: "the gateway's retries and spend caps" },
  // Turns each request into the provider's API call; the probe replaces the providers.
  { path: "src/gateway/providers/", why: "the gateway's provider requests" },
  // Carry tool calls to the fake Quiver and its results back.
  { path: "src/quiver/client.ts", why: "the Quiver client" },
  { path: "src/quiver/transport.ts", why: "the Quiver client" },
  // Answers tool calls from the fixture workspace; the probe calls no tool.
  { path: "src/eval/fake-quiver", why: "the fake Quiver's answers" },
  // Not listed: src/skills/loader.ts. What it parses (skill body, contract) shows in the prompt and
  // the tool list, and its file readers only serve the skill's and adapters' own folders, which
  // the folder and adapter rules cover.
  // Chooses how each harness runs a skill; the probe calls evalSkill directly.
  { path: "src/harness.ts", why: "the harness setup" },
  // The Claude Code harness builds its own prompts and servers; the probe runs only the gateway path.
  { path: "scripts/claude-code-eval/", why: "the Claude Code harness" },
];

/** The path rule, used only when a commit cannot be fingerprinted. `code` inputs ignore Markdown and the release CLI. */
export const PATH_RULE: readonly { path: string; label: string; code?: boolean }[] = [
  { path: "skills/conventions", label: "the conventions (skills/conventions/)" },
  { path: "skills/_template", label: "the skill template (skills/_template/)" },
  { path: "fixtures", label: "the fixture workspace (fixtures/)" },
  { path: "src", label: "the eval harness or grader (src/)", code: true },
  { path: "scripts/claude-code-eval", label: "the Claude Code eval harness (scripts/claude-code-eval/)", code: true },
];

/** Files under a `code` input of the path rule that no eval reads: docs and the release CLI itself. */
export const NOT_EVAL_CODE = /(^src\/release\/)|(^src\/(program|cli)\.ts$)|(\.md$)/;

/** Folders under skills/ that are not skills. */
const NOT_SKILLS = new Set(["conventions", "_template"]);

export interface Selection {
  base: string;
  head: string;
  /** Why every skill must run. Empty when a changed-only release is enough. */
  full: string[];
  /** Skills a changed-only release runs, sorted. */
  skills: string[];
  /** Why each of those skills runs. */
  why: Record<string, string[]>;
  /** Every skill at head, sorted. */
  all: string[];
  /** "fingerprint" when both commits were fingerprinted, else "paths" (the coarser path rule). */
  method: "fingerprint" | "paths";
  /** Why the path rule was used, for the plan. */
  note?: string;
  /** Head's fingerprints, when taken. */
  fingerprints?: Record<string, string>;
}

function filesOrThrow(git: Git, rev: string, path: string): Record<string, string> {
  const map = git.blobs(rev, path);
  if (map === null) throw new ConfigError(`commit ${rev} is not in this clone; fetch it (git fetch origin) and try again`);
  return map;
}

/** Folder names directly under `top` in a blob map. */
function folders(map: Record<string, string>, top: string): { names: Set<string> } {
  const names = new Set<string>();
  for (const path of Object.keys(map)) {
    const rest = path.slice(top.length + 1).split("/");
    if (rest.length > 1) names.add(rest[0]!);
  }
  return { names };
}

function changedFiles(before: Record<string, string>, after: Record<string, string>, keep: (p: string) => boolean): string[] {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...paths].filter((p) => keep(p) && before[p] !== after[p]).sort();
}

/** The default draft and judge models in src/config.ts at a commit. */
export function defaultModels(configText: string | null): { draft: string | null; judge: string | null } {
  const pick = (key: string): string | null => (configText ? (new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(configText)?.[1] ?? null) : null);
  return { draft: pick("draft"), judge: pick("judge") };
}

/** Adapter categories a skill names in `metadata.artemis-adapters` ("analytics (optional), treg" gives analytics, treg). */
export function adapterCategories(skillMd: string | null): string[] {
  const line = skillMd ? /^\s*artemis-adapters:\s*"?([^"\n]*)"?\s*$/m.exec(skillMd)?.[1] : undefined;
  if (!line) return [];
  return line
    .split(",")
    .map((s) => /^\s*([a-z0-9][a-z0-9-]*)/.exec(s)?.[1] ?? "")
    .filter((s) => s && s !== "none");
}

/** An adapter's `metadata.artemis-adapter-category`. */
export function adapterCategory(adapterMd: string | null): string | null {
  return adapterMd ? (/^\s*artemis-adapter-category:\s*"?([a-z0-9][a-z0-9-]*)"?/m.exec(adapterMd)?.[1] ?? null) : null;
}

const listed = (files: string[]): string => `${files.slice(0, 3).join(", ")}${files.length > 3 ? `, and ${files.length - 3} more` : ""}`;

/** Changes to code the fingerprint cannot see, grouped by what the code does. */
function afterPromptReasons(git: Git, base: string, head: string): string[] {
  const matches = (p: string, path: string): boolean => !p.endsWith(".md") && p.startsWith(path);
  const changed = [
    ...changedFiles(git.blobs(base, "src") ?? {}, git.blobs(head, "src") ?? {}, () => true),
    ...changedFiles(git.blobs(base, "scripts/claude-code-eval") ?? {}, git.blobs(head, "scripts/claude-code-eval") ?? {}, () => true),
  ];
  const byWhy = new Map<string, string[]>();
  for (const p of changed) {
    const hit = AFTER_PROMPT_CODE.find((c) => matches(p, c.path));
    if (hit) byWhy.set(hit.why, [...(byWhy.get(hit.why) ?? []), p]);
  }
  return [...byWhy].map(([why, files]) => `${why} changed (${listed(files)}), which acts after the prompts are built`);
}

function pathRuleReasons(git: Git, base: string, head: string): string[] {
  const reasons: string[] = [];
  for (const input of PATH_RULE) {
    const keep = (p: string): boolean => !input.code || !NOT_EVAL_CODE.test(p);
    const changed = changedFiles(git.blobs(base, input.path) ?? {}, git.blobs(head, input.path) ?? {}, keep);
    if (changed.length) reasons.push(`${input.label} changed: ${listed(changed)}`);
  }
  const before = defaultModels(git.show(base, "src/config.ts"));
  const after = defaultModels(git.show(head, "src/config.ts"));
  if (before.draft !== after.draft) reasons.push(`the default draft model changed (${before.draft ?? "none"} to ${after.draft ?? "none"})`);
  if (before.judge !== after.judge) reasons.push(`the default judge model changed (${before.judge ?? "none"} to ${after.judge ?? "none"})`);
  return reasons;
}

function fingerprintBoth(fingerprinter: Fingerprinter | undefined, base: string, head: string): { before: Record<string, string>; after: Record<string, string> } | { note: string } {
  const fallback = "Using the path rule instead: a change to src/, the conventions, the skill template or the fixtures runs every skill.";
  if (!fingerprinter) return { note: `No eval fingerprints were taken. ${fallback}` };
  const before = fingerprinter(base);
  if (!before.ok) return { note: `Could not fingerprint base ${base.slice(0, 7)} (${before.reason}). ${fallback}` };
  const after = fingerprinter(head);
  if (!after.ok) return { note: `Could not fingerprint ${head.slice(0, 7)} (${after.reason}). ${fallback}` };
  return { before: before.skills, after: after.skills };
}

/**
 * Compares `head` with `base` and returns the skills a release must run, or why it must run them
 * all. With a fingerprinter it compares what each skill's evals send; without one, or when a
 * commit cannot be fingerprinted, it falls back to the path rule.
 */
export function selectAffected(git: Git, base: string, head: string, fingerprinter?: Fingerprinter): Selection {
  const skillMaps = [filesOrThrow(git, base, "skills"), filesOrThrow(git, head, "skills")] as const;
  const adapterMaps = [git.blobs(base, "adapters") ?? {}, git.blobs(head, "adapters") ?? {}] as const;
  const [skillsBefore, skillsAfter] = skillMaps.map((m) => folders(m, "skills")) as [ReturnType<typeof folders>, ReturnType<typeof folders>];
  const [adaptersBefore, adaptersAfter] = adapterMaps.map((m) => folders(m, "adapters")) as [ReturnType<typeof folders>, ReturnType<typeof folders>];
  const prints = fingerprintBoth(fingerprinter, base, head);
  const byPrint = "before" in prints;
  const full = byPrint ? afterPromptReasons(git, base, head) : pathRuleReasons(git, base, head);
  if (!byPrint) {
    const isLoose = (p: string): boolean => p.split("/").length === 2;
    const looseChanged = changedFiles({ ...skillMaps[0], ...adapterMaps[0] }, { ...skillMaps[1], ...adapterMaps[1] }, isLoose);
    if (looseChanged.length) full.push(`files outside any skill or adapter folder changed: ${looseChanged.join(", ")}`);
  }

  const all = [...skillsAfter.names].filter((n) => !NOT_SKILLS.has(n) && git.show(head, `skills/${n}/SKILL.md`) !== null).sort();
  const why: Record<string, string[]> = {};
  const add = (skill: string, reason: string): void => void (why[skill] = [...(why[skill] ?? []), reason]);

  for (const name of all) {
    const before = skillsBefore.names.has(name) ? git.tree(base, `skills/${name}`) : null;
    if (before === null) add(name, "new skill");
    else if (before !== git.tree(head, `skills/${name}`)) add(name, "its folder changed");
    if (byPrint && before !== null && prints.before[name] !== prints.after[name]) add(name, "what its evals send changed");
  }

  const changedCategories = new Map<string, string[]>();
  for (const name of new Set([...adaptersBefore.names, ...adaptersAfter.names])) {
    if (name === "_template") continue;
    const before = adaptersBefore.names.has(name) ? git.tree(base, `adapters/${name}`) : null;
    const after = adaptersAfter.names.has(name) ? git.tree(head, `adapters/${name}`) : null;
    if (before === after) continue;
    for (const rev of [base, head]) {
      const category = adapterCategory(git.show(rev, `adapters/${name}/SKILL.md`));
      if (category) changedCategories.set(category, [...new Set([...(changedCategories.get(category) ?? []), name])]);
    }
  }
  if (changedCategories.size) {
    for (const name of all) {
      for (const category of adapterCategories(git.show(head, `skills/${name}/SKILL.md`))) {
        const adapters = changedCategories.get(category);
        if (adapters) add(name, `uses the changed ${category} adapter (${adapters.join(", ")})`);
      }
    }
  }
  return {
    base,
    head,
    full,
    skills: Object.keys(why).sort(),
    why,
    all,
    method: byPrint ? "fingerprint" : "paths",
    ...(byPrint ? { fingerprints: prints.after } : { note: prints.note }),
  };
}

/**
 * The newest approved commit `head` descends from: an approved release record that meets every
 * rule, or an approved bootstrap base. Null when there is none.
 */
export function findBase(recordsDir: string, git: Git, head: string): string | null {
  if (!existsSync(recordsDir)) return null;
  let best: { sha: string; distance: number } | null = null;
  for (const file of readdirSync(recordsDir).filter((f) => /^[0-9a-f]{40}\.json$/.test(f))) {
    const sha = file.slice(0, 40);
    if (sha === head) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(recordsDir, file), "utf8"));
    } catch {
      continue;
    }
    const approved = Boolean((raw as { approval?: unknown }).approval) && recordProblems(raw, sha).length === 0;
    if (!approved) continue;
    if (!isBootstrapBase(raw) && (raw as { passed?: unknown }).passed !== true) continue;
    const distance = git.distance(sha, head);
    if (distance === null) continue;
    if (!best || distance < best.distance) best = { sha, distance };
  }
  return best?.sha ?? null;
}

/** Tree ids of every folder under skills/ at `rev` (conventions and _template included). */
export function skillTrees(git: Git, rev: string): Record<string, string> {
  const { names } = folders(filesOrThrow(git, rev, "skills"), "skills");
  const trees: Record<string, string> = {};
  for (const name of [...names].sort()) {
    const id = git.tree(rev, `skills/${name}`);
    if (id) trees[name] = id;
  }
  return trees;
}

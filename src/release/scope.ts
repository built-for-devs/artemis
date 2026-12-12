// Which skills a release must run. A changed-only release runs the skills affected since an
// approved base:
// - skills whose folder changed, or that are new;
// - skills that use an adapter that changed;
// - skills whose eval fingerprint changed (src/release/probe/): what their evals send and are
//   given on both harnesses, what their tools return for fixed inputs, the rubrics and template
//   they can observe, and how the agent loop and the grading decide a run.
// What the probe cannot run is listed in AFTER_PROMPT_CODE; a change to it runs every skill (a
// full release). When a commit cannot be fingerprinted, the coarser path rule applies instead and
// the plan says so.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ConfigError } from "../errors.ts";
import type { Fingerprinter, ProbeId } from "./fingerprint.ts";
import type { Git } from "./git.ts";
import { upstreamAt } from "./gate.ts";
import { configDefaultsIn, RELEASE_MODELS_FILE, releaseModelsAt, type ReadModels } from "./release-models-reader.ts";
import { recordProblems } from "./rules.ts";
import { isBootstrapBase } from "./schema.ts";
import { usableBaseProblems } from "./verify.ts";

/** The part of an AFTER_PROMPT_CODE file that counts, when it is not the whole file. */
type Pick = (text: string | null) => unknown;

const parseJson = (text: string | null): Record<string, unknown> => {
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { unparsable: text };
  }
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The runtime dependencies in package.json; its version and scripts change no eval. */
const dependencies: Pick = (text) => {
  const j = parseJson(text);
  return { dependencies: j["dependencies"], overrides: j["overrides"], type: j["type"], engines: j["engines"] };
};

/** Every locked package except the root entry, whose version moves with each release. */
const lockedPackages: Pick = (text) => {
  const packages = { ...((parseJson(text)["packages"] ?? {}) as Record<string, unknown>) };
  delete packages[""];
  return packages;
};

/**
 * plugin.json fields that Claude Code does not act on and never shows the model (see
 * docs/RELEASING.md for each). Every other field counts, including fields added later.
 */
export const MANIFEST_METADATA = [
  "$schema", "displayName", "version", "description", "author", "homepage", "repository", "license", "keywords",
  "metadata", "icon", "documentationUrl", "supportUrl", "privacyPolicyUrl", "termsOfServiceUrl", "network",
] as const;

/** The plugin manifest without its metadata fields. */
const manifestRuntime: Pick = (text) => {
  const kept = { ...parseJson(text) };
  for (const key of MANIFEST_METADATA) delete kept[key];
  return kept;
};

/** The spend caps in src/config.ts DEFAULTS; the model ids there reach the fingerprint. */
const spendDefaults: Pick = (text) => ["perJobUsd", "perDayUsd"].map((k) => (text ? (new RegExp(`\\b${k}:\\s*([0-9.]+)`).exec(text)?.[1] ?? null) : null));

/**
 * What changes eval results and the fingerprint probe cannot run, so any change here runs every
 * skill. A path ending in "/" is a folder; any other path also matches files that start with it.
 * Markdown never counts. `pick` narrows a file to the part that matters.
 *
 * Not listed, because the probe runs it: the agent loop (src/runner/loop.ts), the tool runner and
 * its handlers (src/runner/tools.ts), every fake-Quiver tool (src/eval/fake-quiver*), how the
 * Claude Code workspace is built (src/eval/fake-quiver-workspace.ts), the Quiver client
 * (src/quiver/), grading and pass/fail (src/eval/), reading the grader's reply (src/util/json.ts)
 * and the skill loader (src/skills/loader.ts).
 */
export const AFTER_PROMPT_CODE: readonly { path: string; why: string; pick?: Pick }[] = [
  // Retries, backoff and spend caps act only on model errors and real costs; the probe's scripted
  // adapter never fails and costs nothing.
  { path: "src/gateway/index.ts", why: "the gateway's retries and spend caps" },
  // Prices turn tokens into the cost the spend caps stop a run at.
  { path: "src/gateway/prices.ts", why: "the model prices behind the spend caps" },
  // The default spend caps can stop a run part-way.
  { path: "src/config.ts", why: "the default spend caps", pick: spendDefaults },
  // Turns each request into a provider SDK call. The probe replaces the providers, and their SDKs
  // would reach the network.
  { path: "src/gateway/providers/", why: "the gateway's provider requests" },
  // Picks the harness and its options for a release; the probe calls evalSkill directly.
  { path: "src/harness.ts", why: "the harness setup" },
  // The Claude Code harness's CLI flags, stdio servers, stream parsing and grader call need the
  // claude CLI, which the probe does not run. (Its workspace building is probed.)
  { path: "scripts/claude-code-eval/", why: "the Claude Code harness" },
  // `claude --plugin-dir` loads the plugin from this manifest: its name (every skill is named
  // under it), component paths, MCP servers, hooks and settings. Metadata fields do not count.
  { path: ".claude-plugin/plugin.json", why: "the plugin manifest Claude Code loads", pick: manifestRuntime },
  // A dependency bump can change the MCP SDK, zod schemas and error text the evals see.
  { path: "package.json", why: "the runtime dependencies", pick: dependencies },
  { path: "package-lock.json", why: "the locked dependencies", pick: lockedPackages },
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

/** The reason a skill runs when only its fingerprint changed: a shared piece reached it. */
export const FINGERPRINT_REASON = "its eval fingerprint changed";

export interface Selection {
  base: string;
  head: string;
  /** Why every skill must run under rule 1: `shared` and `models` together. */
  full: string[];
  /** Shared changes the fingerprints do not narrow to single skills. Rule 2 (select.ts) answers them with the sample. */
  shared: string[];
  /** Changes to the release models. Every rule answers them with a full release. */
  models: string[];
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
  /** Head's fingerprints, when taken, and the probe that took them. */
  fingerprints?: Record<string, string>;
  probe?: ProbeId;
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
export const defaultModels = configDefaultsIn;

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

/** Changes to what the fingerprint cannot see, grouped by what it does. */
function afterPromptReasons(git: Git, base: string, head: string): string[] {
  const byWhy = new Map<string, string[]>();
  for (const entry of AFTER_PROMPT_CODE) {
    const changed = changedFiles(git.blobs(base, entry.path) ?? {}, git.blobs(head, entry.path) ?? {}, (p) => !p.endsWith(".md") && p.startsWith(entry.path));
    const real = entry.pick ? changed.filter((p) => !same(entry.pick!(git.show(base, p)), entry.pick!(git.show(head, p)))) : changed;
    if (real.length) byWhy.set(entry.why, [...(byWhy.get(entry.why) ?? []), ...real]);
  }
  return [...byWhy].map(([why, files]) => `${why} changed (${listed(files)}), which the eval fingerprint cannot check`);
}

/** What AFTER_PROMPT_CODE holds at a commit: per file, its blob id or the part of it that counts. Equal at two commits exactly when afterPromptReasons finds no change. */
export function afterPromptState(git: Git, rev: string): [string, unknown][] {
  return AFTER_PROMPT_CODE.flatMap((entry) =>
    Object.entries(git.blobs(rev, entry.path) ?? {})
      .filter(([p]) => !p.endsWith(".md") && p.startsWith(entry.path))
      .map(([p, blob]): [string, unknown] => [p, entry.pick ? entry.pick(git.show(rev, p)) : blob]),
  );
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

/**
 * The models a release runs reach every skill's result, and the probe does not see them, so any
 * change to them runs every skill. A commit's release models are its RELEASE_MODELS, or its
 * config defaults when it has no src/release/models.ts. The one exemption is the file's first
 * arrival: a base whose history never had it (releases there ran the config defaults, which the
 * rest of the scope already compares). Removing the file always counts.
 */
function releaseModelReasons(git: Git, base: string, head: string): string[] {
  const before = releaseModelsAt(git, base);
  const after = releaseModelsAt(git, head);
  const pair = (m: ReadModels): string => `draft ${m.draft ?? "none"} and judge ${m.judge ?? "none"}`;
  if (before.from === "config" && after.from === "config") return [];
  if (before.from === "release" && after.from === "config") return [`${RELEASE_MODELS_FILE} was removed, so releases would fall back to the src/config.ts defaults (${pair(after.models)})`];
  if (before.from === "config" && !git.touched(base, RELEASE_MODELS_FILE)) return [];
  const [a, b] = [before.models, after.models];
  if (a.draft === b.draft && a.judge === b.judge) return [];
  return [`the release models changed (${pair(a)} to ${pair(b)})`];
}

function fingerprintBoth(fingerprinter: Fingerprinter | undefined, base: string, head: string, probeAt: string | undefined): { before: Record<string, string>; after: Record<string, string>; probe: ProbeId } | { note: string } {
  const fallback = "Using the path rule instead: a change to src/, the conventions, the skill template or the fixtures runs every skill.";
  if (!fingerprinter) return { note: `No eval fingerprints were taken. ${fallback}` };
  const before = fingerprinter(base, probeAt);
  if (!before.ok) return { note: `Could not fingerprint base ${base.slice(0, 7)} (${before.reason}). ${fallback}` };
  const after = fingerprinter(head, probeAt);
  if (!after.ok) return { note: `Could not fingerprint ${head.slice(0, 7)} (${after.reason}). ${fallback}` };
  return { before: before.skills, after: after.skills, probe: after.probe };
}

/**
 * Compares `head` with `base` and returns the skills a release must run, or why it must run them
 * all. With a fingerprinter it compares what each skill's evals send; without one, or when a
 * commit cannot be fingerprinted, it falls back to the path rule.
 */
export function selectAffected(git: Git, base: string, head: string, fingerprinter?: Fingerprinter, probeAt?: string): Selection {
  const skillMaps = [filesOrThrow(git, base, "skills"), filesOrThrow(git, head, "skills")] as const;
  const adapterMaps = [git.blobs(base, "adapters") ?? {}, git.blobs(head, "adapters") ?? {}] as const;
  const [skillsBefore, skillsAfter] = skillMaps.map((m) => folders(m, "skills")) as [ReturnType<typeof folders>, ReturnType<typeof folders>];
  const [adaptersBefore, adaptersAfter] = adapterMaps.map((m) => folders(m, "adapters")) as [ReturnType<typeof folders>, ReturnType<typeof folders>];
  const prints = fingerprintBoth(fingerprinter, base, head, probeAt);
  const byPrint = "before" in prints;
  const shared = byPrint ? afterPromptReasons(git, base, head) : pathRuleReasons(git, base, head);
  const models = releaseModelReasons(git, base, head);
  if (!byPrint) {
    const isLoose = (p: string): boolean => p.split("/").length === 2;
    const looseChanged = changedFiles({ ...skillMaps[0], ...adapterMaps[0] }, { ...skillMaps[1], ...adapterMaps[1] }, isLoose);
    if (looseChanged.length) shared.push(`files outside any skill or adapter folder changed: ${looseChanged.join(", ")}`);
  }

  const all = [...skillsAfter.names].filter((n) => !NOT_SKILLS.has(n) && git.show(head, `skills/${n}/SKILL.md`) !== null).sort();
  const why: Record<string, string[]> = {};
  const add = (skill: string, reason: string): void => void (why[skill] = [...(why[skill] ?? []), reason]);

  for (const name of all) {
    const before = skillsBefore.names.has(name) ? git.tree(base, `skills/${name}`) : null;
    if (before === null) add(name, "new skill");
    else if (before !== git.tree(head, `skills/${name}`)) add(name, "its folder changed");
    if (byPrint && before !== null && prints.before[name] !== prints.after[name]) add(name, FINGERPRINT_REASON);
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
    full: [...shared, ...models],
    shared,
    models,
    skills: Object.keys(why).sort(),
    why,
    all,
    method: byPrint ? "fingerprint" : "paths",
    ...(byPrint ? { fingerprints: prints.after, probe: prints.probe } : { note: prints.note }),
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
    if (best && distance >= best.distance) continue;
    // Its trees must match its commit and its own base chain must hold.
    if (usableBaseProblems(recordsDir, sha, git).length) continue;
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

/**
 * The catalog's skills at `rev` that a release never runs, because their upstream repo tests them
 * (rule 3). Empty under rule 2. A changed-only release passes its base (see upstreamAt).
 */
export function upstreamOf(git: Git, rev: string, base?: string): string[] {
  return upstreamAt(git, rev, Object.keys(skillTrees(git, rev)).filter((n) => n !== "conventions" && n !== "_template"), base);
}

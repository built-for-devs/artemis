// The models every `artemis release` runs, on both harnesses. A release checks that each skill
// works on a cheap model, so it runs Haiku for the session and the grader. Production keeps its
// own defaults in src/config.ts. A case that passes only on a stronger model fails the release.
// `artemis verify` reads this file at the record's commit, so a record must name these models.
// Quiver's vendor gate also parses this file's text with `git show`, without importing it. Keep
// RELEASE_MODELS declared once, as a plain object literal of string ids: no Object.freeze,
// constants or spreads, or the gate refuses every release.

import type { Git } from "./git.ts";

export interface ModelPair {
  draft: string;
  judge: string;
}

export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;

/** Where RELEASE_MODELS is written; verify and the release scope read it at a commit with git. */
export const RELEASE_MODELS_FILE = "src/release/models.ts";

/** Model ids as release code compares them; a field is null when it cannot be read. */
export interface ReadModels {
  draft: string | null;
  judge: string | null;
}

/** RELEASE_MODELS as written in a copy of this file; a field is null when it cannot be read. */
export function releaseModelsIn(text: string): ReadModels {
  const body = /^export const RELEASE_MODELS\b[^=\n]*=\s*\{([^}]*)\}/m.exec(text)?.[1] ?? "";
  const pick = (key: string): string | null => new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(body)?.[1] ?? null;
  return { draft: pick("draft"), judge: pick("judge") };
}

/** The default draft and judge models in a copy of src/config.ts. */
export function configDefaultsIn(configText: string | null): ReadModels {
  const pick = (key: string): string | null => (configText ? (new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(configText)?.[1] ?? null) : null);
  return { draft: pick("draft"), judge: pick("judge") };
}

/**
 * Whether a model id a receipt names is `want`: the same id, or the same after a provider prefix
 * ("anthropic/claude-haiku-5-5") or a date suffix ("claude-haiku-5-5-20261001") is dropped.
 */
export function sameModel(recorded: string, want: string): boolean {
  const bare = recorded.includes("/") ? recorded.slice(recorded.lastIndexOf("/") + 1) : recorded;
  return bare === want || bare.replace(/-\d{8}$/, "") === want;
}

/** The models releases run at a commit: its RELEASE_MODELS, or its config defaults before this file existed. */
export function releaseModelsAt(git: Git, rev: string): { models: ReadModels; from: "release" | "config" } {
  const file = git.show(rev, RELEASE_MODELS_FILE);
  if (file !== null) return { models: releaseModelsIn(file), from: "release" };
  return { models: configDefaultsIn(git.show(rev, "src/config.ts")), from: "config" };
}

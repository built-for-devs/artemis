// The models every `artemis release` runs, on both harnesses. A release checks that each skill
// works on a cheap model, so it runs Haiku for the session and the grader. Production keeps its
// own defaults in src/config.ts. A case that passes only on a stronger model fails the release.
// `artemis verify` reads this file at the record's commit, so a record must name these models.
// Quiver's vendor gate also parses this file's text with `git show`, without importing it. Keep
// RELEASE_MODELS declared once, as a plain object literal of string ids: no Object.freeze,
// constants or spreads, or the gate refuses every release.

export interface ModelPair {
  draft: string;
  judge: string;
}

export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;

/** Where RELEASE_MODELS is written; verify and the release scope read it at a commit with git. */
export const RELEASE_MODELS_FILE = "src/release/models.ts";

/** RELEASE_MODELS as written in a copy of this file; a field is null when it cannot be read. */
export function releaseModelsIn(text: string): { draft: string | null; judge: string | null } {
  const body = /^export const RELEASE_MODELS\b[^=\n]*=\s*\{([^}]*)\}/m.exec(text)?.[1] ?? "";
  const pick = (key: string): string | null => new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(body)?.[1] ?? null;
  return { draft: pick("draft"), judge: pick("judge") };
}

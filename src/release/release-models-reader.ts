// Reads the release models (src/release/models.ts) and the config defaults from a commit's text,
// as verify and the release scope compare them. models.ts holds only the RELEASE_MODELS line;
// Quiver's vendor gate parses the same file the same strict way.
import type { Git } from "./git.ts";

export interface ModelPair {
  draft: string;
  judge: string;
}

/** Model ids as release code compares them; a field is null when it cannot be read. */
export interface ReadModels {
  draft: string | null;
  judge: string | null;
}

/** Where RELEASE_MODELS is written. */
export const RELEASE_MODELS_FILE = "src/release/models.ts";

/** The one line models.ts may hold besides `//` comments and blank lines. */
const CANONICAL = /^export const RELEASE_MODELS = \{ draft: "([A-Za-z0-9._/-]+)", judge: "([A-Za-z0-9._/-]+)" \} as const;$/;

/**
 * Only printable ASCII, tabs, LF and CRLF, after an optional leading BOM. JS also ends a line
 * (and so a `//` comment) at a lone CR, U+2028 and U+2029, which would let code hide behind a
 * comment that this reader skips.
 */
const PLAIN = /^\ufeff?(?:[\x20-\x7e\t\n]|\r\n)*$/;

/**
 * RELEASE_MODELS from a copy of models.ts. The text must be plain (PLAIN); after dropping blank
 * lines and `//` lines, exactly the canonical line must remain. Anything else gives null.
 */
export function releaseModelsIn(text: string): ModelPair | null {
  if (!PLAIN.test(text)) return null;
  const lines = text.replace(/^\ufeff/, "").split("\n").map((l) => l.replace(/\r$/, "")).filter((l) => l.trim() !== "" && !l.trimStart().startsWith("//"));
  if (lines.length !== 1) return null;
  const m = CANONICAL.exec(lines[0]!);
  return m ? { draft: m[1]!, judge: m[2]! } : null;
}

/** The default draft and judge models in a copy of src/config.ts. */
export function configDefaultsIn(configText: string | null): ReadModels {
  const pick = (key: string): string | null => (configText ? (new RegExp(`\\b${key}:\\s*"([^"]+)"`).exec(configText)?.[1] ?? null) : null);
  return { draft: pick("draft"), judge: pick("judge") };
}

/**
 * The models releases run at a commit: its RELEASE_MODELS, or its config defaults before
 * models.ts existed. An unreadable models.ts gives null ids, which match no record.
 */
export function releaseModelsAt(git: Git, rev: string): { models: ReadModels; from: "release" | "config" } {
  const file = git.show(rev, RELEASE_MODELS_FILE);
  if (file !== null) return { models: releaseModelsIn(file) ?? { draft: null, judge: null }, from: "release" };
  return { models: configDefaultsIn(git.show(rev, "src/config.ts")), from: "config" };
}

/**
 * Whether a model id a receipt names is `want`: the same id, or the same after dropping an
 * "anthropic/" prefix (OpenRouter) or a date suffix ("claude-haiku-5-5-20261001"). No other prefix.
 */
export function sameModel(recorded: string, want: string): boolean {
  const bare = recorded.startsWith("anthropic/") ? recorded.slice("anthropic/".length) : recorded;
  if (bare.includes("/")) return false;
  return bare === want || bare.replace(/-\d{8}$/, "") === want;
}

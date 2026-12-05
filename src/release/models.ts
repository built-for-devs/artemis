// The models every `artemis release` runs, on both harnesses. A release checks that each skill
// works on a cheap model, so it runs Haiku for the session and the grader. Production keeps its
// own defaults in src/config.ts. A case that passes only on a stronger model fails the release.
//
// `artemis verify` and Quiver's vendor gate read this file as text with `git show`, without
// importing it. Keep it to `//` comments, blank lines and the one line below, exactly in this
// form: no imports, other exports, Object.freeze, constants, spreads or trailing comments.
// Anything else fails every release. The reader is src/release/release-models-reader.ts.

export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;

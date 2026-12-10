// The run journal: the passes releases have finished (one pass is one run of all of a skill's
// cases), so a stopped release continues instead of starting again, and a later commit reuses the
// passes whose inputs did not change. One file for every commit. A pass is reused only for the same
// inputs (pass-inputs.ts), harness, models, run number and case content. A finished pass counts
// whatever its result, so stopping, or releasing again, never re-rolls a failure. It holds results
// only, never case content.
//
// The file is only ever appended to, one whole line per write, so passes that finish together, or
// two commands running at once, cannot lose or mix each other's lines. A passed record ends the
// passes it used with a "used" line.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";

export const JOURNAL_DIR = ".release-runs";
export const JOURNAL_FILE = `${JOURNAL_DIR}/passes.jsonl`;

const Key = z.string().regex(/^[0-9a-f]{64}$/);
const PassSchema = z.strictObject({
  key: Key,
  /** The commit the pass ran at. */
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  /** Case id to run result. */
  runs: z.record(z.string().regex(/^\d+$/), z.string().regex(/^([+-]+|error|pass|fail|unsafe)$/)),
  receipt: z.strictObject({ models: z.array(z.string()), inputTokens: z.number(), outputTokens: z.number(), costUsd: z.number() }),
});
const LineSchema = z.union([PassSchema, z.strictObject({ used: z.array(Key) })]);
export type Pass = Omit<z.output<typeof PassSchema>, "key">;

export interface Journal {
  get(key: string): Pass | undefined;
  /** Saves a finished pass. The first result under a key stands; a second one is not written. */
  put(key: string, pass: Pass): void;
  /** Ends these passes: a passed record holds them now, and a later release runs them afresh. */
  clear(keys: readonly string[]): void;
}

/**
 * Everything a finished pass depends on, as one hash. `inputs` is the skill's pass-inputs.ts hash;
 * without one (no eval fingerprint) the pass counts only for `sha`.
 */
export function passKey(parts: { sha: string; inputs: string | null; harness: string; models: { draft: string; judge: string }; skill: string; sealed: boolean; run: number; content: unknown }): string {
  const { sha, inputs, harness, models, skill, sealed, run, content } = parts;
  const at = inputs === null ? ["sha", sha] : ["inputs", inputs];
  return createHash("sha256").update(JSON.stringify([2, at, harness, models.draft, models.judge, skill, sealed, run, content])).digest("hex");
}

/** The journal of the repo at `root`. A line that cannot be read (a kill mid-write) is skipped, so its pass runs again. */
export function fileJournal(root: string): Journal {
  const file = join(root, JOURNAL_FILE);
  const passes = new Map<string, Pass>();
  if (existsSync(file)) {
    for (const text of readFileSync(file, "utf8").split("\n")) {
      let line: z.output<typeof LineSchema>;
      try {
        line = LineSchema.parse(JSON.parse(text));
      } catch {
        continue;
      }
      if ("used" in line) {
        for (const key of line.used) passes.delete(key);
        continue;
      }
      const { key, ...pass } = line;
      // The first result stands.
      if (!passes.has(key)) passes.set(key, pass);
    }
  }
  const append = (line: unknown): void => {
    mkdirSync(dirname(file), { recursive: true });
    // The leading newline ends a line a kill may have cut short.
    appendFileSync(file, `\n${JSON.stringify(line)}`);
  };
  return {
    get: (key) => passes.get(key),
    put: (key, pass) => {
      if (passes.has(key)) return;
      append({ key, ...pass });
      passes.set(key, pass);
    },
    clear: (keys) => {
      const held = keys.filter((k) => passes.has(k));
      if (held.length) append({ used: held });
      for (const key of held) passes.delete(key);
    },
  };
}

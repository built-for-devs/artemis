// The run journal: what releases have finished, so a stopped release continues instead of starting
// again, and a later commit reuses the results whose inputs did not change. A pass is one run of all
// of a skill's cases; its key covers its inputs (pass-inputs.ts), harness, models, run number and
// case content. Each case is saved under that key as it finishes, so a pass that stops halfway keeps
// what it has. A finished case counts whatever its result: stopping, or releasing again, never
// re-rolls a failure. It holds results only, never case content.
//
// One file for every commit and every worktree (git.sharedDir()). It is only ever appended to, one
// whole line per write, so two writers cannot lose or mix each other's lines. A passed record ends
// the passes it used with a "used" line.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export const JOURNAL_FILE = "passes.jsonl";

const Key = z.string().regex(/^[0-9a-f]{64}$/);
const SavedSchema = z.strictObject({
  key: Key,
  /** The commit it ran at. */
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  /** Case id to run result: one case, or several when the harness gave them together. */
  runs: z.record(z.string().regex(/^\d+$/), z.string().regex(/^([+-]+|error|pass|fail|unsafe)$/)),
  /** Claude Code versions that ran it. Not part of the key: the CLI updates itself. */
  claude: z.array(z.string()).optional(),
  receipt: z.strictObject({ models: z.array(z.string()), inputTokens: z.number(), outputTokens: z.number(), costUsd: z.number() }),
});
const LineSchema = z.union([SavedSchema, z.strictObject({ used: z.array(Key) })]);
export type Saved = Omit<z.output<typeof SavedSchema>, "key">;

export interface Journal {
  /** What is saved under a key, in the order saved. No case is in it twice. */
  get(key: string): readonly Saved[];
  /**
   * Saves finished cases. The first result of a case under a key stands, also one another process
   * saved since: a second one is not used, so read the results with get().
   */
  put(key: string, saved: Saved): void;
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
  return createHash("sha256").update(JSON.stringify([3, at, harness, models.draft, models.judge, skill, sealed, run, content])).digest("hex");
}

/** `saved` without the cases `held` already has; null when none is left. */
function onlyNew(held: readonly Saved[], saved: Saved): Saved | null {
  const runs = Object.fromEntries(Object.entries(saved.runs).filter(([id]) => !held.some((h) => id in h.runs)));
  return Object.keys(runs).length ? { ...saved, runs } : null;
}

/** Reads journal lines. One that cannot be read (a kill mid-write) is skipped, so its case runs again. */
function readLines(text: string): Map<string, readonly Saved[]> {
  const passes = new Map<string, readonly Saved[]>();
  for (const raw of text.split("\n")) {
    let line: z.output<typeof LineSchema>;
    try {
      line = LineSchema.parse(JSON.parse(raw));
    } catch {
      continue;
    }
    if ("used" in line) {
      for (const key of line.used) passes.delete(key);
      continue;
    }
    const { key, ...saved } = line;
    const held = passes.get(key) ?? [];
    const fresh = onlyNew(held, saved);
    if (fresh) passes.set(key, [...held, fresh]);
  }
  return passes;
}

function journalOver(read: () => string, append: (text: string) => void): Journal {
  let passes = readLines(read());
  // The leading newline ends a line a kill may have cut short.
  const write = (line: unknown): void => append(`\n${JSON.stringify(line)}`);
  return {
    get: (key) => passes.get(key) ?? [],
    put: (key, saved) => {
      passes = readLines(read());
      const fresh = onlyNew(passes.get(key) ?? [], saved);
      if (!fresh) return;
      write({ key, ...fresh });
      // Read back: another process may have saved the same case just before.
      passes = readLines(read());
    },
    clear: (keys) => {
      const held = keys.filter((k) => passes.has(k));
      if (held.length) write({ used: held });
      passes = readLines(read());
    },
  };
}

/** The journal in `dir` (git.sharedDir()). */
export function fileJournal(dir: string): Journal {
  const file = join(dir, JOURNAL_FILE);
  return journalOver(
    () => (existsSync(file) ? readFileSync(file, "utf8") : ""),
    (text) => {
      mkdirSync(dir, { recursive: true });
      appendFileSync(file, text);
    },
  );
}

/** A journal that runs `check` before it saves, so nothing is saved once the check throws. */
export function checkedJournal(journal: Journal, check: () => void): Journal {
  return {
    ...journal,
    put: (key, saved) => {
      check();
      journal.put(key, saved);
    },
  };
}

/** A journal of one run only, for a release that neither reads nor saves passes. */
export function memoryJournal(): Journal {
  let all = "";
  return journalOver(() => all, (text) => void (all += text));
}

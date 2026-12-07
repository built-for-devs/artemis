// The run journal: what a release has finished so far, so a killed release continues instead of
// starting again. One line per pass (one run of all of a skill's cases). A pass is reused only for
// the same commit, harness, models, run number and case content. A finished pass counts whatever
// its result, so stopping and starting again never re-rolls a failure. It holds results only,
// never case content, and is deleted once the record is written.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";

export const JOURNAL_DIR = ".release-runs";

const PassSchema = z.strictObject({
  key: z.string().regex(/^[0-9a-f]{64}$/),
  /** Case id to run result. */
  runs: z.record(z.string().regex(/^\d+$/), z.string().regex(/^([+-]+|error|pass|fail|unsafe)$/)),
  receipt: z.strictObject({ models: z.array(z.string()), inputTokens: z.number(), outputTokens: z.number(), costUsd: z.number() }),
});
export type Pass = Omit<z.output<typeof PassSchema>, "key">;

export interface Journal {
  get(key: string): Pass | undefined;
  put(key: string, pass: Pass): void;
  clear(): void;
}

/** Everything a finished pass depends on, as one hash. */
export function passKey(parts: { sha: string; harness: string; models: { draft: string; judge: string }; skill: string; sealed: boolean; run: number; content: unknown }): string {
  const { sha, harness, models, skill, sealed, run, content } = parts;
  return createHash("sha256").update(JSON.stringify([1, sha, harness, models.draft, models.judge, skill, sealed, run, content])).digest("hex");
}

/** A journal file for one commit. A line that cannot be read (a kill mid-write) is skipped, so its pass runs again. */
export function fileJournal(root: string, sha: string): Journal {
  const file = join(root, JOURNAL_DIR, `${sha}.jsonl`);
  const passes = new Map<string, Pass>();
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      try {
        const { key, ...pass } = PassSchema.parse(JSON.parse(line));
        // The first result stands.
        if (!passes.has(key)) passes.set(key, pass);
      } catch {
        continue;
      }
    }
  }
  return {
    get: (key) => passes.get(key),
    put: (key, pass) => {
      passes.set(key, pass);
      mkdirSync(dirname(file), { recursive: true });
      // The leading newline ends a line a kill may have cut short.
      appendFileSync(file, `\n${JSON.stringify({ key, ...pass })}`);
    },
    clear: () => {
      passes.clear();
      rmSync(file, { force: true });
    },
  };
}

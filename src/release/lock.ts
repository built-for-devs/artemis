// One release or --runs-only at a time per repo: two at once would run the same pass twice, and the
// second result could replace a failure. Each process writes a lock file named after its pid, then
// looks for others. So a dead process's file can be removed without a race, and two that start
// together refuse rather than both go on.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ConfigError } from "../errors.ts";
import { JOURNAL_DIR } from "./journal.ts";

const LOCK = /^lock-(\d+)$/;

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM: it runs, as another user. Anything else: no such process.
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Repos this process holds: its own lock file does not say whether a second run here may start. */
const held = new Set<string>();

const refuse = (pid: number, file: string): ConfigError =>
  new ConfigError(`another artemis release is running in this repo (process ${pid}). Wait for it to end, or stop it, then run this again. If process ${pid} is not a release, delete ${file}`);

/** Runs `work` while holding the repo's lock. Throws ConfigError when another release holds it. */
export async function withRunLock<T>(root: string, work: () => Promise<T>): Promise<T> {
  const dir = join(resolve(root), JOURNAL_DIR);
  const own = join(dir, `lock-${process.pid}`);
  if (held.has(dir)) throw refuse(process.pid, own);
  held.add(dir);
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(own, "");
    for (const name of readdirSync(dir)) {
      const pid = Number(LOCK.exec(name)?.[1] ?? process.pid);
      if (pid === process.pid) continue;
      if (isRunning(pid)) {
        // A file gone by now was let go between the listing and the check.
        if (existsSync(join(dir, name))) throw refuse(pid, join(dir, name));
      } else rmSync(join(dir, name), { force: true });
    }
    return await work();
  } finally {
    rmSync(own, { force: true });
    held.delete(dir);
  }
}

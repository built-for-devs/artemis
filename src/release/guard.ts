// Keeps a running release tied to its commit. Runs read the working tree for hours, so a moved HEAD
// or any change to a file they can read would put results of something else in the record.
import { errorMessage, TreeChangedError } from "../errors.ts";
import type { Git } from "./git.ts";
import { READ_PATHSPECS } from "./pass-inputs.ts";

export interface TreeGuard {
  /** Throws TreeChangedError when the tree is not, or at any time since the first check was not, what the commit holds. */
  check(): Promise<void>;
}

export function treeGuard(git: Git, sha: string): TreeGuard {
  let newest: number | undefined;
  let failed: TreeChangedError | undefined;
  let running: Promise<void> | undefined;
  let next: Promise<void> | undefined;

  const problem = async (): Promise<string | null> => {
    const now = await git.now(READ_PATHSPECS).catch((err: unknown) => errorMessage(err));
    if (typeof now === "string") return `git could not check the files: ${now}`;
    if (now.head !== sha) return `HEAD moved to ${now.head.slice(0, 7)}`;
    if (now.changed.length) return `changed: ${now.changed.slice(0, 5).join(", ")}${now.changed.length > 5 ? ", ..." : ""}`;
    newest ??= now.newest;
    // A file edited and put back between two checks matches the commit again, but not its old time.
    return now.newest === newest ? null : "a file was changed and put back";
  };
  const look = async (): Promise<void> => {
    if (failed) throw failed;
    const why = await problem();
    if (why) failed ??= new TreeChangedError(`stopped, and no record was written: the files a release reads changed while it ran (${why}). Go back to a clean ${sha.slice(0, 7)} and run the same command again; the runs saved before the change are reused.`);
    if (failed) throw failed;
  };
  const start = (): Promise<void> => {
    const p: Promise<void> = look().finally(() => {
      if (running === p) running = undefined;
    });
    running = p;
    return p;
  };
  return {
    // Hundreds of passes ask at once. Those that ask during a check share the one after it: a check
    // already under way may have read a file before the change they ask about.
    check: () => {
      if (!running) return start();
      next ??= running.catch(() => undefined).then(() => {
        next = undefined;
        return start();
      });
      return next;
    },
  };
}

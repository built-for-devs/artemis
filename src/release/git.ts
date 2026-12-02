// The git facts a release needs: the exact commit, whether the tree is clean, the repo root.
import { execFileSync } from "node:child_process";

export interface Git {
  head(): string;
  /** Paths with uncommitted changes, ignoring releases/ (where records are written). */
  dirty(): string[];
  root(): string;
}

export function realGit(cwd: string): Git {
  const run = (args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  return {
    head: () => run(["rev-parse", "HEAD"]),
    dirty: () =>
      run(["status", "--porcelain"])
        .split("\n")
        .map((l) => l.slice(3).trim())
        .filter((p) => p && !p.startsWith("releases/")),
    root: () => run(["rev-parse", "--show-toplevel"]),
  };
}

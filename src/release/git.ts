// The git facts a release needs: the exact commit, whether the tree is clean, the tree objects of
// the evaluated folders, and the repo root.
import { execFileSync } from "node:child_process";

/** The folders a release evaluates. Their tree object ids at the commit go into the record. */
export const EVALUATED = ["skills", "adapters", "fixtures"] as const;
export type Evaluated = (typeof EVALUATED)[number];

export interface Git {
  head(): string;
  /** Paths with uncommitted or untracked changes, ignoring releases/ (where records are written). */
  dirty(): string[];
  /** Paths under these folders that differ from HEAD, including untracked and ignored files. */
  changedIn(paths: readonly string[]): string[];
  /** The tree object id of `<rev>:<path>`, or null when that commit or path does not exist. */
  tree(rev: string, path: string): string | null;
  /** Every file path under `path` at `rev`, or null when that commit does not exist. */
  files(rev: string, path: string): string[] | null;
  /** The content of `<rev>:<path>`, or null when it does not exist. */
  show(rev: string, path: string): string | null;
  root(): string;
}

/** Files whose presence never changes what an eval reads. */
const NOISE = /(^|\/)\.DS_Store$/;

/**
 * Parses `git status --porcelain -z` output. Each entry is `XY <path>`, NUL-terminated, with no
 * quoting; a rename or copy is followed by its source path as a second entry. Paths under
 * releases/ and OS noise files are dropped.
 */
export function parsePorcelainZ(out: string): string[] {
  const parts = out.split("\0");
  const paths: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i]!;
    if (entry.length < 4) continue;
    const xy = entry.slice(0, 2);
    paths.push(entry.slice(3));
    if (xy.includes("R") || xy.includes("C")) {
      const source = parts[i + 1];
      if (source) paths.push(source);
      i += 1;
    }
  }
  return paths.filter((p) => !p.startsWith("releases/") && !NOISE.test(p));
}

export function realGit(cwd: string): Git {
  const raw = (args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8" });
  return {
    head: () => raw(["rev-parse", "HEAD"]).trim(),
    dirty: () => parsePorcelainZ(raw(["status", "--porcelain", "-z", "--untracked-files=all"])),
    changedIn: (paths) => parsePorcelainZ(raw(["status", "--porcelain", "-z", "--untracked-files=all", "--ignored=matching", "--", ...paths])),
    tree: (rev, path) => {
      try {
        return execFileSync("git", ["rev-parse", "--verify", "--quiet", `${rev}:${path}`], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
      } catch {
        return null;
      }
    },
    files: (rev, path) => {
      try {
        return execFileSync("git", ["ls-tree", "-r", "-z", "--name-only", rev, "--", path], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
          .split("\0")
          .filter(Boolean);
      } catch {
        return null;
      }
    },
    show: (rev, path) => {
      try {
        return execFileSync("git", ["show", `${rev}:${path}`], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
      } catch {
        return null;
      }
    },
    root: () => raw(["rev-parse", "--show-toplevel"]).trim(),
  };
}

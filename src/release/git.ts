// The git facts a release needs: the exact commit, whether the tree is clean, the tree objects of
// the evaluated folders, and the repo root.
import { execFile, execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

/** The folders a release evaluates. Their tree object ids at the commit go into the record. */
export const EVALUATED = ["skills", "adapters", "fixtures"] as const;
export type Evaluated = (typeof EVALUATED)[number];

/** HEAD and the state of some paths at one moment. */
export interface TreeNow {
  head: string;
  /** As changedIn. */
  changed: string[];
  /** The latest modification time among the tracked files, in ms. */
  newest: number;
}

export interface Git {
  head(): string;
  /** HEAD and these paths as they are now, without blocking: a release asks while runs are in progress. */
  now(paths: readonly string[]): Promise<TreeNow>;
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
  /** Where releases keep their journal and lock: in the git directory, which every worktree of the repo shares. */
  sharedDir(): string;
  /** Blob id per file under `path` at `rev` (file path to blob id), or null when that commit does not exist. */
  blobs(rev: string, path: string): Record<string, string> | null;
  /** Commits from `base` to `head` when `base` is an ancestor of `head` (0 when equal), else null. */
  distance(base: string, head: string): number | null;
  /** The full sha of a commit ref, or null when it is not a commit in this clone. */
  resolve(ref: string): string | null;
  /**
   * Whether any commit up to and including `rev` added, changed or removed `path`. True whenever
   * that cannot be proven false: in a shallow clone (history stops early) or when git fails.
   */
  touched(rev: string, path: string): boolean;
}

/** What releases and local evals write; no eval reads it. */
const OUTPUTS = ["releases/", "scripts/claude-code-eval/results/"] as const;

/** Files whose presence never changes what an eval reads. */
const NOISE = /(^|\/)\.DS_Store$/;

/**
 * Parses `git status --porcelain -z` output. Each entry is `XY <path>`, NUL-terminated, with no
 * quoting; a rename or copy is followed by its source path as a second entry. Paths under
 * OUTPUTS and OS noise files are dropped.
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
  return paths.filter((p) => !OUTPUTS.some((o) => p.startsWith(o)) && !NOISE.test(p));
}

/** Parses `git ls-tree -r -z` output (`<mode> <type> <id>\t<path>` entries) into path to blob id. */
export function parseLsTreeZ(out: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const entry of out.split("\0")) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const id = entry.slice(0, tab).split(" ")[2];
    if (id) map[entry.slice(tab + 1)] = id;
  }
  return map;
}

const statusArgs = (paths: readonly string[]): string[] => ["status", "--porcelain", "-z", "--untracked-files=all", "--ignored=matching", "--", ...paths];

/**
 * The paths a status of `paths` found. For a pattern such as `:(glob)*.md`, git also lists every
 * ignored folder it did not look into (node_modules/, dist/): those hold no match, so they go.
 */
function changedPaths(out: string, paths: readonly string[]): string[] {
  const plain = paths.filter((p) => !p.startsWith(":"));
  return parsePorcelainZ(out).filter((p) => !p.endsWith("/") || plain.some((q) => p === `${q}/` || p.startsWith(`${q}/`) || q.startsWith(p)));
}

async function treeNow(cwd: string, paths: readonly string[]): Promise<TreeNow> {
  // No optional locks: a status that refreshes the index would get in the way of the person's own git.
  const run = async (args: string[]): Promise<string> => (await promisify(execFile)("git", ["--no-optional-locks", ...args], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })).stdout;
  const tracked = await run(["ls-files", "-z", "--", ...paths]);
  const files = tracked.split("\0").filter((p) => p && !NOISE.test(p));
  const times = await Promise.all(files.map((p) => stat(join(cwd, p)).then((s) => s.mtimeMs, () => 0)));
  // After the times, so a change made meanwhile shows here and not as a time alone.
  const [head, status] = await Promise.all([run(["rev-parse", "HEAD"]), run(statusArgs(paths))]);
  return { head: head.trim(), changed: changedPaths(status, paths), newest: times.reduce((a, b) => Math.max(a, b), 0) };
}

export function realGit(cwd: string): Git {
  const raw = (args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8" });
  return {
    head: () => raw(["rev-parse", "HEAD"]).trim(),
    now: (paths) => treeNow(cwd, paths),
    dirty: () => parsePorcelainZ(raw(["status", "--porcelain", "-z", "--untracked-files=all"])),
    changedIn: (paths) => changedPaths(raw(statusArgs(paths)), paths),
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
    // Git may answer relative to cwd.
    sharedDir: () => join(realpathSync(resolve(cwd, raw(["rev-parse", "--git-common-dir"]).trim())), "artemis-release"),
    blobs: (rev, path) => {
      try {
        const out = execFileSync("git", ["ls-tree", "-r", "-z", rev, "--", path], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
        return parseLsTreeZ(out);
      } catch {
        return null;
      }
    },
    distance: (base, head) => {
      const quiet = { cwd, encoding: "utf8" as const, stdio: ["ignore", "pipe", "ignore"] as ["ignore", "pipe", "ignore"] };
      try {
        execFileSync("git", ["merge-base", "--is-ancestor", base, head], quiet);
        return Number(execFileSync("git", ["rev-list", "--count", `${base}..${head}`], quiet).trim());
      } catch {
        return null;
      }
    },
    touched: (rev, path) => {
      const quiet = { cwd, encoding: "utf8" as const, stdio: ["ignore", "pipe", "ignore"] as ["ignore", "pipe", "ignore"] };
      try {
        if (execFileSync("git", ["rev-parse", "--is-shallow-repository"], quiet).trim() !== "false") return true;
        return execFileSync("git", ["log", "-1", "--format=%H", rev, "--", path], quiet).trim() !== "";
      } catch {
        return true;
      }
    },
    resolve: (ref) => {
      try {
        return execFileSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
      } catch {
        return null;
      }
    },
  };
}

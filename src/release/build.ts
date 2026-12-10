// Ties dist/ to the commit a release records. `npm run build` (scripts/build.mjs) stamps dist/ with a
// hash of the source it compiled and of the files it wrote. A release compares both with the commit
// and with dist/ as it is, so neither uncommitted edits, an old build, nor a later plain `tsc` passes
// for a build of the commit. Only a release checks: every other command runs with or without a stamp.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ConfigError } from "../errors.ts";
import type { Git } from "./git.ts";

export const STAMP_FILE = "build-stamp.json";

/** What tsconfig.build.json compiles, and the settings it compiles with. */
const SOURCE_DIRS = ["src", "scripts/claude-code-eval"] as const;
const SETTINGS = ["tsconfig.json", "tsconfig.build.json"] as const;

export interface Stamp {
  source: string;
  output: string;
}

/** One hash of a set of files, from their paths and git blob ids. */
const hashOf = (blobs: Record<string, string>): string => createHash("sha256").update(JSON.stringify(Object.entries(blobs).sort(([a], [b]) => (a < b ? -1 : 1)))).digest("hex");

const blobId = (file: string): string => {
  const content = readFileSync(file);
  return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
};

/** Every file under `dir`, relative to it, with forward slashes. */
const filesIn = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(dir.length + 1).replaceAll("\\", "/")) : [];

/** The source on disk under `root`, committed or not. */
export function sourceOnDisk(root: string): string {
  const paths = [...SETTINGS.filter((p) => existsSync(join(root, p))), ...SOURCE_DIRS.flatMap((d) => filesIn(join(root, d)).filter((p) => p.endsWith(".ts")).map((p) => `${d}/${p}`))];
  return hashOf(Object.fromEntries(paths.map((p) => [p, blobId(join(root, p))])));
}

/** The same source as a commit holds it. */
export function sourceAt(git: Git, sha: string): string {
  const settings = SETTINGS.flatMap((p) => Object.entries(git.blobs(sha, p) ?? {}));
  const code = SOURCE_DIRS.flatMap((d) => Object.entries(git.blobs(sha, d) ?? {})).filter(([p]) => p.endsWith(".ts"));
  return hashOf(Object.fromEntries([...settings, ...code]));
}

/** The built files as they are now, without the stamp. */
const outputOf = (dist: string): string => hashOf(Object.fromEntries(filesIn(dist).filter((p) => p !== STAMP_FILE).map((p) => [p, blobId(join(dist, p))])));

export const writeStamp = (dist: string, source: string): void => writeFileSync(join(dist, STAMP_FILE), `${JSON.stringify({ source, output: outputOf(dist) } satisfies Stamp, null, 2)}\n`);

function readStamp(dist: string): Partial<Stamp> | null {
  try {
    return JSON.parse(readFileSync(join(dist, STAMP_FILE), "utf8")) as Partial<Stamp> | null;
  } catch {
    return null;
  }
}

/** The dist/ this code runs from, or null when it runs from the TypeScript source, which is the commit's own. */
export function runningDist(url = import.meta.url): string | null {
  const file = fileURLToPath(url);
  return file.endsWith(".js") ? join(file, "..", "..", "..") : null;
}

/** Refuses a release whose code in `dist` was not built from the commit. */
export function assertBuilt(dist: string | null, git: Git, sha: string): void {
  if (dist === null) return;
  const stamp = readStamp(dist);
  const why = !stamp ? "dist/ has no build stamp" : stamp.source !== sourceAt(git, sha) ? `dist/ was not built from ${sha.slice(0, 7)}` : stamp.output !== outputOf(dist) ? "dist/ changed after it was built" : null;
  if (why) throw new ConfigError(`${why}, so this release would not run the commit's own code; run npm run build, then run this again`);
}

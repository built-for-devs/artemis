// Runs the eval fingerprint probe (src/release/probe/) on any commit. It checks the commit out in
// a temporary `git worktree`, puts in the probe folder of one chosen commit (by default this
// clone's HEAD; for verify, the record's own), and runs it there with Node. The probe gets no
// keys, no HOME, may read only the worktree and node_modules (Node's permission model), and can
// start no process. Each result names the probe it came from: its version, sha256 and commit.
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const PROBE_DIR = "src/release/probe";
export const PROBE_ENTRY = `${PROBE_DIR}/run.ts`;
const PROBE_TIMEOUT_MS = 15 * 60 * 1000;

/** Which probe produced a set of fingerprints. */
export interface ProbeId {
  version: number;
  /** sha256 of the probe folder's files (path and content, sorted by path). */
  sha256: string;
  /** The commit the probe folder was taken from. */
  commit: string;
}

export type FingerprintResult = { ok: true; skills: Record<string, string>; probe: ProbeId } | { ok: false; reason: string };

/** Fingerprints every skill at `sha` with the probe of `probeAt` (default: HEAD), or says why it cannot. */
export type Fingerprinter = (sha: string, probeAt?: string) => FingerprintResult;

/** Only what Node needs to start: no model keys, no ARTEMIS_* settings, no HOME. */
function probeEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of ["PATH", "TMPDIR", "TMP", "TEMP", "SystemRoot"]) {
    const value = env[name];
    if (value !== undefined) out[name] = value;
  }
  return out;
}

/** Node's permission flag: `--permission` from Node 23.5, `--experimental-permission` before. */
export function permissionFlag(version = process.versions.node): string {
  const [major = 0, minor = 0] = version.split(".").map(Number);
  return major > 23 || (major === 23 && minor >= 5) ? "--permission" : "--experimental-permission";
}

function parseProbe(stdout: string): { ok: true; skills: Record<string, string>; version: number } | { ok: false; reason: string } {
  try {
    const parsed = JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as { version?: unknown; skills?: unknown };
    if (!Number.isInteger(parsed.version) || typeof parsed.skills !== "object" || parsed.skills === null) return { ok: false, reason: "the probe printed an unknown format" };
    const skills = parsed.skills as Record<string, unknown>;
    if (!Object.values(skills).every((v) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v))) return { ok: false, reason: "the probe printed a bad fingerprint" };
    return { ok: true, skills: skills as Record<string, string>, version: parsed.version as number };
  } catch {
    return { ok: false, reason: "the probe printed no fingerprints" };
  }
}

/** The probe folder's files at a commit, path to content, or null when the commit has none. */
export function probeFiles(repoRoot: string, commit: string): Record<string, string> | null {
  const git = (args: string[]): string => execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 });
  try {
    const paths = git(["ls-tree", "-r", "--name-only", commit, "--", PROBE_DIR]).split("\n").filter(Boolean).sort();
    if (!paths.includes(PROBE_ENTRY)) return null;
    return Object.fromEntries(paths.map((p) => [p, git(["show", `${commit}:${p}`])]));
  } catch {
    return null;
  }
}

export function probeSha256(files: Record<string, string>): string {
  const h = createHash("sha256");
  for (const p of Object.keys(files).sort()) h.update(`${p}\0${files[p]}\0`);
  return h.digest("hex");
}

const short = (sha: string): string => sha.slice(0, 7);

/**
 * Fingerprints commits of the repo at `repoRoot` with its node_modules. Results are cached per
 * sha and probe for the life of the fingerprinter.
 */
export function worktreeFingerprinter(repoRoot: string): Fingerprinter {
  const cache = new Map<string, FingerprintResult>();
  const git = (args: string[]): string => execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const run = (sha: string, probeCommit: string, files: Record<string, string>): FingerprintResult => {
    const modules = join(repoRoot, "node_modules");
    if (!existsSync(modules)) return { ok: false, reason: "node_modules is missing; run npm ci" };
    const dir = mkdtempSync(join(tmpdir(), "artemis-fingerprint-"));
    let interrupted = false;
    const onSignal = (): void => void (interrupted = true);
    process.on("SIGINT", onSignal);
    try {
      try {
        git(["worktree", "add", "--detach", "--quiet", dir, sha]);
      } catch {
        return { ok: false, reason: `could not check out ${short(sha)} in a temporary worktree` };
      }
      try {
        // The resolved path: under the permission model, resolving a symlinked folder such as
        // macOS /var would need read access to the folders above it.
        symlinkSync(realpathSync(modules), join(dir, "node_modules"), "dir");
        rmSync(join(dir, PROBE_DIR), { recursive: true, force: true });
        for (const [p, text] of Object.entries(files)) {
          mkdirSync(dirname(join(dir, p)), { recursive: true });
          writeFileSync(join(dir, p), text);
        }
      } catch (err) {
        return { ok: false, reason: `could not set up the probe in the worktree: ${err instanceof Error ? err.message : String(err)}` };
      }
      const readable = [...new Set([dir, realpathSync(dir), modules, realpathSync(modules)])];
      const res = spawnSync(
        process.execPath,
        [permissionFlag(), ...readable.map((p) => `--allow-fs-read=${p}`), "--experimental-strip-types", "--disable-warning=ExperimentalWarning", PROBE_ENTRY],
        { cwd: realpathSync(dir), env: probeEnv(process.env), encoding: "utf8", timeout: PROBE_TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 },
      );
      if (res.status !== 0) {
        const why = (res.stderr || res.error?.message || "").trim().split("\n").find((l) => /Error|denied|ERR_/.test(l))?.slice(0, 300) ?? (res.stderr || "").trim().split("\n")[0]?.slice(0, 300) ?? `exit ${res.status ?? res.signal}`;
        return { ok: false, reason: `the probe failed at ${short(sha)}: ${why}` };
      }
      const parsed = parseProbe(res.stdout);
      if (!parsed.ok) return parsed;
      return { ok: true, skills: parsed.skills, probe: { version: parsed.version, sha256: probeSha256(files), commit: probeCommit } };
    } finally {
      for (const step of [() => git(["worktree", "remove", "--force", dir]), () => rmSync(dir, { recursive: true, force: true }), () => git(["worktree", "prune"])]) {
        try {
          step();
        } catch {
          // Keep cleaning up: the next step removes what this one left.
        }
      }
      process.off("SIGINT", onSignal);
      if (interrupted) process.kill(process.pid, "SIGINT");
    }
  };
  return (sha, probeAt) => {
    let probeCommit: string;
    try {
      probeCommit = git(["rev-parse", "--verify", "--quiet", `${probeAt ?? "HEAD"}^{commit}`]);
    } catch {
      return { ok: false, reason: `${probeAt ? short(probeAt) : "HEAD"} is not a commit in this clone` };
    }
    const key = `${sha}:${probeCommit}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const files = probeFiles(repoRoot, probeCommit);
    const result: FingerprintResult = files ? run(sha, probeCommit, files) : { ok: false, reason: `${short(probeCommit)} has no fingerprint probe (${PROBE_DIR})` };
    cache.set(key, result);
    return result;
  };
}

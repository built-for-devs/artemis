// Runs the eval fingerprint probe (fingerprint-probe.ts) on any commit: it checks the commit out
// in a temporary `git worktree`, copies in this checkout's probe so every commit is measured the
// same way, and runs it there with Node. The probe makes no model calls and gets no keys.
import { spawnSync, execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const PROBE_PATH = "src/release/fingerprint-probe.ts";
const PROBE_VERSION = 2;
const PROBE_TIMEOUT_MS = 15 * 60 * 1000;

export type FingerprintResult = { ok: true; skills: Record<string, string> } | { ok: false; reason: string };

/** Fingerprints every skill at a commit, or says why it cannot. */
export type Fingerprinter = (sha: string) => FingerprintResult;

/** Only what Node needs to start: no model keys, no ARTEMIS_* settings. */
function probeEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of ["PATH", "HOME", "TMPDIR", "TMP", "TEMP", "SystemRoot"]) {
    const value = env[name];
    if (value !== undefined) out[name] = value;
  }
  return out;
}

function parseProbe(stdout: string): FingerprintResult {
  try {
    const parsed = JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as { version?: unknown; skills?: unknown };
    if (parsed.version !== PROBE_VERSION || typeof parsed.skills !== "object" || parsed.skills === null) return { ok: false, reason: "the probe printed an unknown format" };
    const skills = parsed.skills as Record<string, unknown>;
    if (!Object.values(skills).every((v) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v))) return { ok: false, reason: "the probe printed a bad fingerprint" };
    return { ok: true, skills: skills as Record<string, string> };
  } catch {
    return { ok: false, reason: "the probe printed no fingerprints" };
  }
}

/**
 * Fingerprints commits of the repo at `repoRoot`, using its node_modules and the probe in this
 * checkout (`probeSource`). Results are cached per sha for the life of the fingerprinter.
 */
export function worktreeFingerprinter(repoRoot: string, probeSource = join(repoRoot, PROBE_PATH)): Fingerprinter {
  const cache = new Map<string, FingerprintResult>();
  const run = (sha: string): FingerprintResult => {
    if (!existsSync(probeSource)) return { ok: false, reason: `this checkout has no ${PROBE_PATH}` };
    if (!existsSync(join(repoRoot, "node_modules"))) return { ok: false, reason: "node_modules is missing; run npm ci" };
    const dir = mkdtempSync(join(tmpdir(), "artemis-fingerprint-"));
    const git = (args: string[]): void => void execFileSync("git", args, { cwd: repoRoot, stdio: ["ignore", "ignore", "pipe"] });
    try {
      try {
        git(["worktree", "add", "--detach", "--quiet", dir, sha]);
      } catch {
        return { ok: false, reason: `could not check out ${sha.slice(0, 7)} in a temporary worktree` };
      }
      symlinkSync(join(repoRoot, "node_modules"), join(dir, "node_modules"), "dir");
      mkdirSync(dirname(join(dir, PROBE_PATH)), { recursive: true });
      copyFileSync(probeSource, join(dir, PROBE_PATH));
      const res = spawnSync(process.execPath, ["--experimental-strip-types", "--disable-warning=ExperimentalWarning", PROBE_PATH], {
        cwd: dir,
        env: probeEnv(process.env),
        encoding: "utf8",
        timeout: PROBE_TIMEOUT_MS,
        maxBuffer: 64 * 1024 * 1024,
      });
      if (res.status !== 0) {
        const why = (res.stderr || res.error?.message || "").trim().split("\n")[0]?.slice(0, 200) || `exit ${res.status}`;
        return { ok: false, reason: `the probe failed at ${sha.slice(0, 7)}: ${why}` };
      }
      return parseProbe(res.stdout);
    } finally {
      try {
        git(["worktree", "remove", "--force", dir]);
      } catch {
        // Fall through to removing the folder and pruning the worktree list.
      }
      rmSync(dir, { recursive: true, force: true });
      try {
        git(["worktree", "prune"]);
      } catch {
        // Nothing left to prune.
      }
    }
  };
  return (sha) => {
    const hit = cache.get(sha);
    if (hit) return hit;
    const result = run(sha);
    cache.set(sha, result);
    return result;
  };
}

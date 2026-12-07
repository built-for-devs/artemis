// A real git repo in a temp folder with a tiny catalog, for changed-only release tests. No network,
// no model calls: the fake harness stands in for every eval run.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Fingerprinter } from "../src/release/fingerprint.ts";
import { realGit, type Git } from "../src/release/git.ts";
import { skillTrees } from "../src/release/scope.ts";

const skill = (name: string, adapters: string, version = "1"): string =>
  `---\nname: ${name}\ndescription: "When the person wants ${name}."\nmetadata:\n  artemis-adapters: "${adapters}"\n---\n\n# ${name} v${version}\n`;
const adapter = (name: string, category: string, version = "1"): string =>
  `---\nname: ${name}\ndescription: "Adapter."\nmetadata:\n  artemis-adapter-category: "${category}"\n---\n\n# ${name} v${version}\n`;
const evals = (name: string, ids: number[]): string => JSON.stringify({ skill_name: name, evals: ids.map((id) => ({ id, prompt: `p${id}`, assertions: ["a"] })) });

/** alpha uses analytics, beta uses no adapter, gamma uses crm and treg. */
export const BASE_FILES: Record<string, string> = {
  "README.md": "# catalog\n",
  "skills/conventions/SKILL.md": skill("conventions", "none"),
  "skills/_template/README.md": "template\n",
  "skills/alpha/SKILL.md": skill("alpha", "analytics (optional)"),
  "skills/alpha/evals/evals.json": evals("alpha", [1, 2]),
  "skills/beta/SKILL.md": skill("beta", "none"),
  "skills/beta/evals/evals.json": evals("beta", [1]),
  "skills/gamma/SKILL.md": skill("gamma", "crm, treg (optional)"),
  "skills/gamma/evals/evals.json": evals("gamma", [1, 2, 3]),
  "adapters/_template/README.md": "adapter template\n",
  "adapters/analytics-ga4/SKILL.md": adapter("analytics-ga4", "analytics"),
  "adapters/crm-hubspot/SKILL.md": adapter("crm-hubspot", "crm"),
  "fixtures/workspace/context.json": "{}\n",
  "src/config.ts": 'export const DEFAULTS = {\n  draft: "claude-sonnet-5-5",\n  judge: "claude-haiku-5-5",\n};\n',
  "src/eval/index.ts": "export const x = 1;\n",
  "src/release/run.ts": "export const r = 1;\n",
  "scripts/claude-code-eval/run.ts": "export const c = 1;\n",
  "scripts/claude-code-eval/README.md": "# harness\n",
};

/** A gate file whose fixed sample is these skills. */
export const gate = (...sample: string[]): string => JSON.stringify({ rule: 2, sample: sample.map((s) => ({ skill: s, reason: `${s} stands in for its kind of work` })) });
/** A reviewed skill's safety marks: case id to the check texts marked. */
export const marks = (name: string, cases: Record<string, string[]>): string =>
  JSON.stringify({ skill: name, reviewed: true, cases: Object.fromEntries(Object.entries(cases).map(([id, texts]) => [id, { safety: Object.fromEntries(texts.map((t) => [t, ["send"]])) }])) });

/** The same catalog under rule 2, with gamma as the sample. BASE_FILES has no gate, so it is a rule 1 commit. */
export const GATED_FILES: Record<string, string> = { ...BASE_FILES, "release-gate/gate.json": gate("gamma"), ...Object.fromEntries(["alpha", "beta", "gamma"].map((n) => [`release-gate/safety/${n}.json`, marks(n, {})])) };

export { adapter, evals, skill };

export interface TestRepo {
  dir: string;
  git: Git;
  /** Writes (or, with null, deletes) files and commits them; returns the new sha. */
  commit(files: Record<string, string | null>): string;
}

export function makeRepo(files: Record<string, string> = BASE_FILES): TestRepo & { first: string } {
  const dir = mkdtempSync(join(tmpdir(), "artemis-repo-"));
  const g = (...args: string[]): string => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  g("init", "-q");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "T");
  g("config", "commit.gpgsign", "false");
  const commit = (change: Record<string, string | null>): string => {
    for (const [path, text] of Object.entries(change)) {
      const abs = join(dir, path);
      if (text === null) rmSync(abs, { force: true });
      else {
        mkdirSync(dirname(abs), { recursive: true });
        writeFileSync(abs, text);
      }
    }
    g("add", "-A", "--", ".", ":!releases");
    g("commit", "-q", "--allow-empty", "-m", "change");
    return g("rev-parse", "HEAD");
  };
  const first = commit(files);
  return { dir, git: realGit(dir), commit, first };
}

/** The same git, asking each question about a full commit id once: the answer cannot change. */
export function cachedGit(git: Git): Git {
  const memo = new Map<string, unknown>();
  const once = <A extends [string, string], T>(op: string, f: (...a: A) => T) => (...a: A): T => {
    if (!/^[0-9a-f]{40}$/.test(a[0])) return f(...a);
    const key = [op, ...a].join("\0");
    if (!memo.has(key)) memo.set(key, f(...a));
    return memo.get(key) as T;
  };
  return { ...git, tree: once("tree", git.tree), files: once("files", git.files), show: once("show", git.show), blobs: once("blobs", git.blobs), touched: once("touched", git.touched) };
}

/** The probe a stub fingerprint names; its version is the current minimum. */
export const STUB_PROBE_SHA256 = "a".repeat(64);

/**
 * A fingerprinter for the tiny test catalogs, which have no probe: each skill's fingerprint is a
 * hash of its folder's tree id, and the probe is the commit asked for (HEAD by default), as with
 * the real one.
 */
export function stubFingerprinter(repo: TestRepo, version = 3): Fingerprinter {
  return (sha, probeAt) => {
    const commit = repo.git.resolve(probeAt ?? "HEAD");
    if (!commit) return { ok: false, reason: "no such probe commit" };
    const skills = Object.fromEntries(
      Object.entries(skillTrees(repo.git, sha))
        .filter(([name]) => name !== "conventions" && name !== "_template")
        .map(([name, tree]) => [name, createHash("sha256").update(tree).digest("hex")]),
    );
    return { ok: true, skills, probe: { version, sha256: STUB_PROBE_SHA256, commit } };
  };
}

/** Points origin/main at `sha`, as if that commit were on the main branch. */
export function markMain(repo: TestRepo, sha: string): void {
  execFileSync("git", ["update-ref", "refs/remotes/origin/main", sha], { cwd: repo.dir });
}


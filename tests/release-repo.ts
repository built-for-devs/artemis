// A real git repo in a temp folder with a tiny catalog, for changed-only release tests. No network,
// no model calls: the fake harness stands in for every eval run.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { realGit, type Git } from "../src/release/git.ts";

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

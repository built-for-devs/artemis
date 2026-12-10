// What a finished pass depends on, as one hash, so a pass made at one commit counts at another
// commit where none of it changed. It must never miss an input: a needless rerun costs a little, a
// stale result is wrong. So it takes the skill's eval fingerprint (src/release/probe/) and adds,
// as git objects, everything the probe cannot run or does not count:
// - AFTER_PROMPT_CODE (scope.ts), the eval code under src/, and how a run is encoded (judge.ts);
// - the fixtures, the conventions and the skill template;
// - the skill's own folder;
// - what else a Claude Code run can load. The session lists every skill and adapter by its
//   frontmatter, so all frontmatter counts. The Skill and Read tools need a name or a path, so the
//   other skills, adapters and docs that the skill, its sealed cases or the conventions name count.
//   A skill named only by one of those is not followed further: that reaches nearly every skill.
import { createHash } from "node:crypto";
import type { Git } from "./git.ts";
import { adapterCategories, adapterCategory, afterPromptState, NOT_EVAL_CODE } from "./scope.ts";

const hash = (v: unknown): string => createHash("sha256").update(JSON.stringify(v)).digest("hex");

/** Folders and files Claude Code loads from a plugin's root besides the ones its manifest names. */
const PLUGIN_PARTS = ["commands", "agents", "hooks", "output-styles", "workflows", "monitors", "bin", ".mcp.json", ".lsp.json", "settings.json", "CLAUDE.md", "connectors"] as const;

/** Files of this repo, outside skills/ and adapters/, that a text names by path. */
const DOC_PATH = /\b(?:docs|connectors|scripts|src|release-gate)\/[\w./-]*\w/g;

/** SKILL.md frontmatter without its `metadata` block, which Claude Code does not show the model. */
function frontmatter(md: string | null): string {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md ?? "")?.[1] ?? md ?? "";
  return block.replace(/^metadata:.*(?:\r?\n[ \t]+.*)*/m, "").trim();
}

/**
 * Whether a text names a skill or adapter in a way a run could follow: `artemis:<name>`, its
 * folder, the name in backticks or bold, "<name> skill", or, for a hyphenated name, anywhere.
 */
export function names(text: string, name: string): boolean {
  if (!text.includes(name)) return false;
  if (name.includes("-")) return new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(text);
  return new RegExp(`(?:artemis:|(?:skills|adapters|\\.\\.)/)${name}(?![\\w-])|\`/?${name}\`|\\*\\*${name}\\*\\*|(?<![\\w-])${name}\`? skill\\b`, "i").test(text);
}

/** Hashes the inputs of one skill's passes; `extra` is text its runs also see (sealed cases). Null without a fingerprint. */
export type PassInputs = (skill: string, extra?: string) => string | null;

export function passInputs(git: Git, sha: string, fingerprints: Record<string, string> | undefined): PassInputs {
  if (!fingerprints) return () => null;
  const skillFiles = git.blobs(sha, "skills") ?? {};
  const adapterFiles = git.blobs(sha, "adapters") ?? {};
  // One pass over the listings, so a folder's hash and text need no git call of their own.
  const byFolder = new Map<string, [string, string][]>();
  for (const [path, blob] of [...Object.entries(skillFiles), ...Object.entries(adapterFiles)].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const parts = path.split("/");
    if (parts.length < 3) continue;
    const folder = `${parts[0]}/${parts[1]}`;
    byFolder.set(folder, [...(byFolder.get(folder) ?? []), [path, blob]]);
  }
  const under = (top: string): string[] => [...byFolder.keys()].filter((f) => f.startsWith(`${top}/`)).map((f) => f.slice(top.length + 1));
  const folder = (path: string): string => hash(byFolder.get(path) ?? null);
  const tree = (path: string): string | null => git.tree(sha, path);
  const textOf = (path: string): string => (byFolder.get(path) ?? []).filter(([p]) => /\.(md|json|txt)$/.test(p)).map(([p]) => git.show(sha, p) ?? "").join("\n");
  const skills = under("skills").filter((n) => n !== "conventions" && n !== "_template");
  const adapters = under("adapters").filter((n) => n !== "_template");
  const adapterMd = new Map(adapters.map((n) => [n, git.show(sha, `adapters/${n}/SKILL.md`)]));
  const conventions = textOf("skills/conventions");
  const loose = (files: Record<string, string>): [string, string][] => Object.entries(files).filter(([p]) => p.split("/").length === 2).sort();
  const shared = hash({
    outside: afterPromptState(git, sha),
    code: Object.entries(git.blobs(sha, "src") ?? {}).filter(([p]) => !NOT_EVAL_CODE.test(p) && p !== "src/config.ts"),
    encoding: tree("src/release/judge.ts"),
    trees: ["fixtures", "skills/conventions", "skills/_template", ...PLUGIN_PARTS].map((p) => [p, tree(p)]),
    loose: [loose(skillFiles), loose(adapterFiles)],
    listing: [...skills.map((n) => [n, frontmatter(git.show(sha, `skills/${n}/SKILL.md`))]), ...adapters.map((n) => [n, frontmatter(adapterMd.get(n) ?? null)])],
  });
  return (skill, extra = "") => {
    const print = fingerprints[skill];
    if (!print) return null;
    const text = [textOf(`skills/${skill}`), conventions, extra].join("\n");
    const categories = new Set(adapterCategories(git.show(sha, `skills/${skill}/SKILL.md`)));
    const docs = [...new Set(text.match(DOC_PATH) ?? [])].sort();
    return hash({
      shared,
      print,
      own: folder(`skills/${skill}`),
      skills: skills.filter((n) => n !== skill && names(text, n)).map((n) => [n, folder(`skills/${n}`)]),
      adapters: adapters.filter((n) => categories.has(adapterCategory(adapterMd.get(n) ?? null) ?? "") || names(text, n)).map((n) => [n, folder(`adapters/${n}`)]),
      docs: docs.map((p) => [p, tree(p)]),
    });
  };
}

/** The paths a pass reads, for treeMatches. */
const READ_PATHS = ["skills", "adapters", "fixtures", "src", "scripts", "connectors", "docs", ".claude-plugin", "package.json", "package-lock.json"] as const;

/**
 * Whether the working tree still holds what `sha` holds. A release runs for hours; a pass that
 * ran while files were edited must not be saved as a result of the commit.
 */
export function treeMatches(git: Git, sha: string): boolean {
  if (git.dirty().some((p) => READ_PATHS.some((r) => p === r || p.startsWith(`${r}/`)))) return false;
  const head = git.head();
  return head === sha || READ_PATHS.every((p) => git.tree(head, p) === git.tree(sha, p));
}

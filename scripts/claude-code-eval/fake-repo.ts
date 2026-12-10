// Dev tool: the fake `repo` MCP server's `read` (adapters/repo-github, "Interface") over the overlay's
// `repoFiles`, the same files the run finds in its working folder. `diff` and `pr`, and a path
// `repoFiles` does not have, are answered from `adapterAnswers.repo`.
import { createHash } from "node:crypto";
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";

type Row = Record<string, unknown>;

const DEFAULT_REF = "main";
const clean = (path: string): string => path.trim().replace(/^(\.?\/)+/, "").replace(/\/+$/, "").replace(/^\.$/, "");
const sha = (text: string): string => createHash("sha1").update(text).digest("hex");

/** The files and folders directly under a folder. */
function entriesOf(files: Map<string, string>, dir: string): Row[] {
  const prefix = dir ? `${dir}/` : "";
  const entries = new Map<string, Row>();
  for (const path of files.keys()) {
    if (!path.startsWith(prefix)) continue;
    const [name = "", ...rest] = path.slice(prefix.length).split("/");
    entries.set(name, { name, path: `${prefix}${name}`, type: rest.length ? "dir" : "file" });
  }
  return [...entries.values()].sort((a, b) => String(a["name"]).localeCompare(String(b["name"])));
}

/** The file or folder at a path in `repoFiles`, or null when it is not there. */
export function readRepo(args: Row, ws: Workspace): Row | null {
  const files = new Map(Object.entries(ws.repoFiles ?? {}).map(([path, text]) => [clean(path), text]));
  const path = clean(String(args["path"]));
  const ref = args["ref"] ?? DEFAULT_REF;
  const text = files.get(path);
  if (text !== undefined) return { path, ref, type: "file", sha: sha(text), content: text, entries: null };
  const entries = entriesOf(files, path);
  return entries.length ? { path, ref, type: "dir", sha: sha(JSON.stringify(entries)), content: null, entries } : null;
}

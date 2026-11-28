// Shared helpers for the repo scripts: list skills and adapters and parse their frontmatter.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

export const ROOT = new URL("..", import.meta.url).pathname;

export function folders(dir) {
  return readdirSync(join(ROOT, dir))
    .filter((name) => !name.startsWith("_") && statSync(join(ROOT, dir, name)).isDirectory())
    .sort();
}

export function frontmatter(path) {
  const text = readFileSync(path, "utf8");
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) throw new Error(`${path}: no frontmatter`);
  return { data: parse(match[1]) ?? {}, body: text.slice(match[0].length) };
}

export function loadAll(dir) {
  return folders(dir).map((name) => {
    const path = join(ROOT, dir, name, "SKILL.md");
    if (!existsSync(path)) return { name, dir, path, error: "no SKILL.md" };
    try {
      return { name, dir, path, ...frontmatter(path) };
    } catch (err) {
      return { name, dir, path, error: err.message };
    }
  });
}

/** A short "what it does" line from a description: first sentence, trigger lead removed, at most about 160 characters. */
export function summary(description) {
  let text = String(description ?? "").replace(/\s+/g, " ").trim().replace(/^Adapter:\s*/i, "");
  text = text.split(/(?<=[.!?])\s/)[0] ?? text;
  text = text.replace(/^When (?:the person|someone|a person|the team) (?:wants|asks|needs)(?: Artemis| Claude)?(?: to)?\s+/i, "");
  text = text.replace(/^(?:help (?:with|planning|designing)\s+)/i, "");
  if (text.length > 170) {
    const cut = text.slice(0, 170);
    const stop = Math.max(cut.lastIndexOf(":"), cut.lastIndexOf(";"), cut.lastIndexOf(","));
    text = (stop > 80 ? cut.slice(0, stop) : cut.slice(0, cut.lastIndexOf(" "))).replace(/[,:;]$/, "") + ".";
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}

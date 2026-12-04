// Shared helpers for the fingerprint probe: hashing, file trees, and keeping results free of the
// checkout's own path and of the clock.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const sha = (v: unknown): string => createHash("sha256").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex");

/** Every file under `dir`, path-sorted, as "path\0sha256" lines; empty when `dir` is missing. */
export function treeHash(dir: string, keep: (path: string) => boolean = () => true): string {
  if (!existsSync(dir)) return "";
  const lines: string[] = [];
  const walk = (d: string, rel: string): void => {
    for (const name of readdirSync(d).sort()) {
      const abs = join(d, name);
      const path = rel ? `${rel}/${name}` : name;
      if (statSync(abs).isDirectory()) walk(abs, path);
      else if (keep(path)) lines.push(`${path}\0${sha(readFileSync(abs).toString("base64"))}`);
    }
  };
  walk(dir, "");
  return lines.join("\n");
}

let checkoutPaths: string[] = [];

/** Records where the checkout is, so `unrooted` can take its path out of results. */
export function setCheckout(paths: string[]): void {
  checkoutPaths = [...new Set(paths)].sort((a, b) => b.length - a.length);
}

/** The text with the checkout's path replaced, so any checkout gives the same text. */
export function unrooted<T extends string | undefined>(text: T): T {
  return checkoutPaths.reduce((t, root) => (t === undefined ? t : (t.split(root).join("<checkout>") as T)), text);
}

export const FROZEN_NOW = Date.parse("2026-06-01T12:00:00.000Z");

/** Freezes the clock so the fake Quiver's dates are the same on every run. */
export function freezeClock(): void {
  const Real = Date;
  class Frozen extends Real {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(FROZEN_NOW);
      else super(...(args as [string]));
    }
    static override now(): number {
      return FROZEN_NOW;
    }
  }
  globalThis.Date = Frozen as DateConstructor;
}

/** A skill's `metadata.<key>` list from its SKILL.md ("a, b (optional)" gives a, b). */
export function contractList(skillMd: string, key: string): string[] {
  const line = new RegExp(`^\\s*${key}:\\s*"?([^"\\n]*)"?\\s*$`, "m").exec(skillMd)?.[1] ?? "";
  return line
    .split(",")
    .map((s) => s.replace(/\(optional\)/i, "").trim().toLowerCase())
    .filter((s) => s && s !== "none");
}

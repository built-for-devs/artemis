// Where a record's runs came from, when some were made at an earlier commit with the same inputs.
// The record itself says nothing about it, so the release prints it and writes
// releases/<sha>.reused.json next to the record. Results and case content never go in it.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** One pass taken from the journal. `sealed` lists the case numbers of a sealed pass. */
export interface ReusedPass {
  skill: string;
  sealed?: number[];
  run: number;
  /** The commit it ran at. */
  sha: string;
  /** The Claude Code versions that ran it. */
  claude?: string[];
}

interface FromCommit {
  commit: string;
  /** The Claude Code versions those runs used, when known. */
  claude_code?: string[];
  /** Skill to the runs (1 to 3) taken from that commit. */
  skills: Record<string, number[]>;
  /** Sealed case number to the runs taken from that commit. */
  sealed: Record<string, number[]>;
}

/** The sidecar's file name ends in this; a record's is `<sha>.json`. */
export const REUSED_FILE = /^[0-9a-f]{40}\.reused\.json$/;
export const reusedPath = (dir: string, sha: string): string => join(dir, `${sha}.reused.json`);

/** Grouped by commit, skill and case, in an order that does not depend on which pass was read first. */
export function byCommit(passes: readonly ReusedPass[]): FromCommit[] {
  const group = (items: [string, number][]): Record<string, number[]> =>
    Object.fromEntries([...new Set(items.map(([k]) => k))].sort().map((k) => [k, items.filter(([n]) => n === k).map(([, run]) => run).sort()]));
  return [...new Set(passes.map((p) => p.sha))].sort().map((commit) => {
    const here = passes.filter((p) => p.sha === commit);
    const versions = [...new Set(here.flatMap((p) => p.claude ?? []))].sort();
    return {
      commit,
      ...(versions.length ? { claude_code: versions } : {}),
      skills: group(here.filter((p) => !p.sealed).map((p) => [p.skill, p.run])),
      sealed: group(here.flatMap((p) => (p.sealed ?? []).map((n): [string, number] => [String(n), p.run]))),
    };
  });
}

/** One line per commit. Sealed cases show as numbers only. */
export function reusedLines(passes: readonly ReusedPass[], head: string): string[] {
  const list = (g: Record<string, number[]>): string => Object.entries(g).map(([name, runs]) => `${name} (${runs.length})`).join(", ");
  return byCommit(passes).map(({ commit, claude_code, skills, sealed }) => {
    const notes = [...(commit === head ? [] : ["same inputs"]), ...(claude_code ? [`Claude Code ${claude_code.join(", ")}`] : [])];
    const parts = [...(Object.keys(skills).length ? [list(skills)] : []), ...(Object.keys(sealed).length ? [`sealed cases ${list(sealed)}`] : [])];
    return `Reused finished runs from ${commit === head ? "this commit" : `commit ${commit.slice(0, 7)}`}${notes.length ? ` (${notes.join("; ")})` : ""}: ${parts.join("; ")}.`;
  });
}

/** Writes the sidecar when any pass ran at another commit, and removes one an earlier record left. */
export function writeReused(dir: string, sha: string, passes: readonly ReusedPass[]): void {
  const reused = byCommit(passes.filter((p) => p.sha !== sha));
  if (reused.length === 0) return rmSync(reusedPath(dir, sha), { force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(reusedPath(dir, sha), `${JSON.stringify({ sha, reused }, null, 2)}\n`);
}

// The eval fingerprint probe. Run from a checkout's root:
//
//   node --experimental-strip-types src/release/fingerprint-probe.ts [skill ...]
//
// For each skill it runs that checkout's own `evalSkill` against the fixture workspace with a
// fake model adapter that records every request and answers at once: the first agent turn calls
// `finish`, and the grader gets an empty grade. Nothing leaves the machine and no model is called.
// The recorded requests are exactly what the skill's evals send before any model answers: the
// system prompt (preamble, conventions, skill body), every tool definition, each case prompt, the
// grader's prompt and template, and the draft and judge model ids. Their sha256, together with
// the fixture data the runs read, is the skill's fingerprint. It prints one JSON object:
// { "version": 1, "skills": { "<skill>": "<sha256>" } }.
//
// `artemis release` copies this file into a temporary worktree of another commit and runs it
// there, so it must import only APIs every catalog commit has: parseConfig, evalSkill,
// listSkills and resolvePluginPaths.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseConfig } from "../config.ts";
import { evalSkill } from "../eval/index.ts";
import { listSkills, resolvePluginPaths } from "../skills/loader.ts";

export const FINGERPRINT_VERSION = 1;

interface Recorded {
  model: string;
  req: unknown;
}

/** Every file under `dir`, path-sorted, as "path\0sha256" lines; empty when `dir` is missing. */
function treeHash(dir: string, keep: (name: string) => boolean = () => true): string {
  if (!existsSync(dir)) return "";
  const lines: string[] = [];
  const walk = (d: string, rel: string): void => {
    for (const name of readdirSync(d).sort()) {
      const abs = join(d, name);
      const path = rel ? `${rel}/${name}` : name;
      if (statSync(abs).isDirectory()) walk(abs, path);
      else if (keep(path)) lines.push(`${path}\0${createHash("sha256").update(readFileSync(abs)).digest("hex")}`);
    }
  };
  walk(dir, "");
  return lines.join("\n");
}

/** A provider adapter that records each request and answers without a model. */
function recorder(log: Recorded[]) {
  return {
    async complete(model: string, req: { purpose?: string }) {
      log.push({ model, req });
      const usage = { inputTokens: 0, outputTokens: 0 };
      if (req.purpose === "eval-grade") return { text: '{"results":[]}', toolCalls: [], usage, stopReason: "end_turn" };
      return { text: "", toolCalls: [{ id: "probe_finish", name: "finish", input: { output: "", headline: "", line: "" } }], usage, stopReason: "tool_use" };
    },
  };
}

export async function fingerprints(root: string, only?: string[]): Promise<Record<string, string>> {
  const plugin = resolvePluginPaths(root);
  const fixtureDir = join(root, "fixtures", "workspace");
  const workspace = treeHash(fixtureDir);
  const synthFiles = treeHash(join(root, "fixtures", "synth")).split("\n");
  // A placeholder key: the recording adapter replaces every provider, so it is never sent.
  const config = parseConfig({ models: { keys: { anthropic: "fingerprint-probe-no-network" } } });
  const skills = (only && only.length ? only : (await listSkills(plugin)).filter((n) => n !== "conventions")).sort();
  const out: Record<string, string> = {};
  for (const skill of skills) {
    const log: Recorded[] = [];
    let error = "";
    try {
      const adapter = recorder(log);
      await evalSkill(skill, { config, fixtureDir, plugin, adapterFactory: () => adapter as never });
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    const synth = synthFiles.filter((l) => l.startsWith(`${skill}-`)).join("\n");
    const material = JSON.stringify({ v: FINGERPRINT_VERSION, requests: log, error, workspace, synth });
    out[skill] = createHash("sha256").update(material).digest("hex");
  }
  return out;
}

const invoked = process.argv[1] && resolve(process.argv[1]).endsWith(join("src", "release", "fingerprint-probe.ts"));
if (invoked) {
  fingerprints(process.cwd(), process.argv.slice(2))
    .then((skills) => process.stdout.write(`${JSON.stringify({ version: FINGERPRINT_VERSION, skills })}\n`))
    .catch((err: unknown) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    });
}

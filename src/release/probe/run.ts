// The eval fingerprint probe. Run from a checkout's root:
//
//   node --experimental-strip-types src/release/probe/run.ts [skill ...]
//
// It fingerprints every skill without calling a model or the network. A skill's fingerprint is
// the sha256 of:
//
// 1. What its gateway evals send (gateway.ts): every case once, the agent finishing at once. The
//    recorded requests hold the system prompt (preamble, conventions, skill body), every tool
//    definition, each case prompt, the grader's prompt and the model ids. Plus the fixture
//    workspace and the skill's fixtures/synth files.
// 2. What its gateway tools do (gateway.ts): every tool called with canned inputs (inputs.ts).
// 3. How a gateway run is decided, the same for all skills (gateway.ts): the agent loop and the
//    grading, through synthetic cases.
// 4. What its Claude Code evals are given (claude-code.ts): every fake-Quiver tool, the
//    workspace built per case, and the rubrics and template the skill can observe.
//
// The clock is frozen and the checkout's path is taken out of results, so the same code gives the
// same fingerprint in any checkout. It prints one JSON object:
// { "version": <PROBE_VERSION>, "skills": { "<skill>": "<sha256>" } }.
//
// `artemis release` runs the probe folder of one commit (normally the one being released) inside
// a temporary worktree of another, so the probe uses only APIs every catalog commit has:
// parseConfig, evalSkill (adapterFactory, cases, maxTurns), listSkills, resolvePluginPaths, and,
// when present, the Claude Code harness's prepare, runSystemPrompt and defaultOptions.
// First: no network for anything the probe loads after this.
import "./no-network.ts";
import { existsSync, readdirSync, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseConfig } from "../../config.ts";
import { listSkills, resolvePluginPaths } from "../../skills/loader.ts";
import { claudeCodeProbe } from "./claude-code.ts";
import { harnessPart, sends, toolsPart, type Ctx, type Req } from "./gateway.ts";
import { freezeClock, setCheckout, sha, treeHash } from "./util.ts";

/** Bump when the probe measures something new; records store it with the probe's own hash. */
export const PROBE_VERSION = 3;

export async function fingerprints(root: string, only?: string[]): Promise<Record<string, string>> {
  setCheckout([realpathSync(root), resolve(root)]);
  const plugin = resolvePluginPaths(root);
  const fixtureDir = join(root, "fixtures", "workspace");
  const workspace = treeHash(fixtureDir);
  const synthFiles = treeHash(join(root, "fixtures", "synth")).split("\n");
  const adaptersDir = join(root, "adapters");
  const adapters = existsSync(adaptersDir) ? readdirSync(adaptersDir).filter((n) => statSync(join(adaptersDir, n)).isDirectory()).sort() : [];
  // A placeholder key: the scripted adapters replace every provider, so it is never sent.
  const config = parseConfig({ models: { keys: { anthropic: "fingerprint-probe-no-network" } } }) as { models: { draft: string; judge: string } };
  const ctx: Ctx = { config, fixtureDir, plugin, adapters };
  const all = (await listSkills(plugin)).filter((n) => n !== "conventions").sort();
  const skills = only && only.length ? [...only].sort() : all;
  const harness = all[0] ? await harnessPart(all[0], ctx) : "";
  const claudeCode = await claudeCodeProbe(root, fixtureDir, config.models);
  const quiverCache = new Map<string, string>();
  const out: Record<string, string> = {};
  for (const skill of skills) {
    const sent = await sends(skill, ctx);
    // Every tool any of the skill's cases sees (a case's remove_tools only takes some away).
    const seen = new Map<string, NonNullable<Req["tools"]>[number]>();
    for (const r of sent.log) for (const t of r.tools ?? []) if (!seen.has(t.name)) seen.set(t.name, t);
    const tools = await toolsPart(skill, ctx, [...seen.values()], quiverCache);
    const synth = synthFiles.filter((l) => l.startsWith(`${skill}-`)).join("\n");
    const cc = claudeCode ? { shared: claudeCode.shared, skill: await claudeCode.skill(skill) } : null;
    out[skill] = sha({ v: PROBE_VERSION, requests: sent.log, error: sent.error, workspace, synth, tools, harness, claudeCode: cc });
  }
  return out;
}

const invoked = process.argv[1] && resolve(process.argv[1]).endsWith(join("src", "release", "probe", "run.ts"));
if (invoked) {
  freezeClock();
  fingerprints(process.cwd(), process.argv.slice(2))
    .then((skills) => process.stdout.write(`${JSON.stringify({ version: PROBE_VERSION, skills })}\n`))
    .catch((err: unknown) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    });
}

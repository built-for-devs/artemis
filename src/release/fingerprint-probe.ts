// The eval fingerprint probe. Run from a checkout's root:
//
//   node --experimental-strip-types src/release/fingerprint-probe.ts [skill ...]
//
// It drives that checkout's own `evalSkill` with scripted model adapters, so nothing leaves the
// machine and no model is called. A skill's fingerprint is the sha256 of three things:
//
// 1. What its evals send. Every case runs once; the agent calls `finish` at once and the grader
//    gets an empty grade. The recorded requests hold the system prompt (preamble, conventions,
//    skill body), every tool definition, each case prompt, the grader's prompt and the model ids.
//    The fixture data the runs read is hashed with them.
// 2. What its tools do. One run calls every tool the skill has, with fixed inputs (empty, required
//    fields only, every field, edge values, wrong types; ids found in earlier results), one tool
//    per turn against the fake Quiver. Every result is hashed. Runs with the same Quiver tools
//    give the same Quiver results, so those are computed once per tool set.
// 3. How a run is decided, the same for every skill: the agent loop (plain answers, bad and
//    repeated finish calls, the turn limit), what the grader is shown (writes included), and how
//    grader replies (pass, fail, malformed, missing, cut off, fenced, by position) become results.
//
// The clock is frozen so dates in results do not change between runs. It prints one JSON object:
// { "version": 2, "skills": { "<skill>": "<sha256>" } }.
//
// `artemis release` copies this file into a temporary worktree of another commit and runs it
// there, so it must import only APIs every catalog commit has: parseConfig, evalSkill (with its
// adapterFactory, cases and maxTurns options), listSkills and resolvePluginPaths.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseConfig } from "../config.ts";
import { evalSkill } from "../eval/index.ts";
import { listSkills, resolvePluginPaths } from "../skills/loader.ts";

export const FINGERPRINT_VERSION = 2;

const FROZEN_NOW = Date.parse("2026-06-01T12:00:00.000Z");
const LOCAL_TOOLS = new Set(["read_skill_file", "load_adapter"]);
/** Turns the tool run may take: one per tool, far more than any skill has. */
const TOOL_RUN_TURNS = 1000;
const LONG = "x".repeat(9000);

type Json = Record<string, unknown>;
interface Part { type: string; id?: string; name?: string; input?: unknown; output?: string; isError?: boolean; text?: string }
interface Req { purpose?: string; system?: string; tools?: { name: string; description?: string; inputSchema?: Json }[]; messages?: { role: string; content: Part[] }[] }
interface Call { id: string; name: string; input: unknown }
type Reply = { text?: string; calls?: Call[] };
type Script = (req: Req, turn: number) => Reply;
/** Which requests a run keeps: all, only the grader's, or none. */
type Record_ = "all" | "grader" | "none";

const sha = (v: unknown): string => createHash("sha256").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex");

/** Every file under `dir`, path-sorted, as "path\0sha256" lines; empty when `dir` is missing. */
function treeHash(dir: string): string {
  if (!existsSync(dir)) return "";
  const lines: string[] = [];
  const walk = (d: string, rel: string): void => {
    for (const name of readdirSync(d).sort()) {
      const abs = join(d, name);
      const path = rel ? `${rel}/${name}` : name;
      if (statSync(abs).isDirectory()) walk(abs, path);
      else lines.push(`${path}\0${sha(readFileSync(abs).toString("base64"))}`);
    }
  };
  walk(dir, "");
  return lines.join("\n");
}

/** A provider adapter that records each request and answers from a script. */
function scripted(log: Req[], record: Record_, agent: Script, graderReply = '{"results":[]}') {
  return {
    async complete(model: string, req: Req) {
      // A copy: the loop keeps adding to the same messages array.
      if (record === "all" || (record === "grader" && req.purpose === "eval-grade")) log.push(JSON.parse(JSON.stringify({ ...req, model })) as Req);
      const usage = { inputTokens: 0, outputTokens: 0 };
      if (req.purpose === "eval-grade") return { text: graderReply, toolCalls: [], usage, stopReason: "end_turn" };
      const turn = (req.messages ?? []).filter((m) => m.role === "assistant").length + 1;
      const r = agent(req, turn);
      return { text: r.text ?? "", toolCalls: r.calls ?? [], usage, stopReason: r.calls?.length ? "tool_use" : "end_turn" };
    },
  };
}

const finishCall = (id: string, input: Json = { output: "probe output", headline: "1 of 2", line: "probe line" }): Call => ({ id, name: "finish", input });
const finishAtOnce: Script = () => ({ calls: [finishCall("probe_finish", { output: "", headline: "", line: "" })] });

// ---- canned tool inputs ----------------------------------------------------------------------

type Mode = "valid" | "edge" | "invalid";

function typeOf(s: Json): string {
  const t = s["type"];
  if (Array.isArray(t)) return String(t[0]);
  if (typeof t === "string") return t;
  const alt = (s["anyOf"] ?? s["oneOf"]) as Json[] | undefined;
  return alt?.[0] ? typeOf(alt[0]) : s["properties"] ? "object" : "string";
}

function validString(key: string, s: Json): string {
  const k = key.toLowerCase();
  if (s["format"] === "date-time" || /(date|_at$|^at$|since|until|^from$|^to$|day|week)/.test(k)) return "2026-05-20T09:00:00.000Z";
  if (/url|link|href|site|domain/.test(k)) return "https://example.com/probe";
  if (/email/.test(k)) return "probe@example.com";
  return `probe ${key}`;
}

function sample(s: Json, mode: Mode, key: string, pickId: (key: string) => string | undefined): unknown {
  const en = s["enum"] as unknown[] | undefined;
  const type = typeOf(s);
  if (mode === "invalid") return en ? "not-in-enum" : type === "string" ? 12345 : type === "number" || type === "integer" ? "not-a-number" : `not-a-${type}`;
  if (en?.length) return mode === "valid" ? en[0] : en[en.length - 1];
  switch (type) {
    case "number":
    case "integer":
      return mode === "valid" ? (typeof s["minimum"] === "number" ? s["minimum"] : 1) : 0;
    case "boolean":
      return mode === "valid";
    case "array":
      return mode === "valid" ? [sample((s["items"] as Json) ?? {}, mode, key, pickId)] : [];
    case "object":
      return mode === "valid" ? fill(s, mode, pickId, false) : {};
    default:
      if (mode === "edge") return "";
      return (/(^id$|_id$|id$|^slug$)/i.test(key) && pickId(key)) || validString(key, s);
  }
}

function fill(s: Json, mode: Mode, pickId: (key: string) => string | undefined, requiredOnly: boolean): Json {
  const props = (s["properties"] ?? {}) as Record<string, Json>;
  const required = new Set((s["required"] ?? []) as string[]);
  const out: Json = {};
  for (const key of Object.keys(props).sort()) if (!requiredOnly || required.has(key)) out[key] = sample(props[key] ?? {}, mode, key, pickId);
  return out;
}

const VERBS = /^(get|list|update|delete|archive|remove|create|save|set|add|log|record|submit|complete|comment|answer|mark|run|restore|apply|propose|pause|resume)_/;
const noun = (tool: string): string => tool.replace(VERBS, "").replace(/s$/, "");

/** Ids seen in earlier tool results, by the tool that returned them. */
function harvest(req: Req): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const m of req.messages ?? []) {
    for (const p of m.content) {
      if (p.type !== "tool_result" || p.isError || !p.name || !p.output) continue;
      const ids = [...p.output.matchAll(/"id"\s*:\s*"([^"]{1,80})"/g)].map((x) => x[1]!).slice(0, 3);
      if (ids.length) seen.set(p.name, [...(seen.get(p.name) ?? []), ...ids]);
    }
  }
  return seen;
}

function inputsFor(tool: { name: string; description?: string; inputSchema?: Json }, req: Req, adapters: string[]): unknown[] {
  if (tool.name === "read_skill_file") {
    const listed = /references\/[^\s,.]+\.[a-z]+/.exec(tool.description ?? "")?.[0];
    return [{ path: "SKILL.md" }, ...(listed ? [{ path: listed }] : []), { path: "references/missing.md" }, { path: "../../package.json" }, { path: "" }, {}];
  }
  if (tool.name === "load_adapter") return [...adapters.slice(0, 2).map((name) => ({ name })), { name: "missing-adapter" }, { name: "../skills/conventions" }, { name: "" }, {}];
  const seen = harvest(req);
  const wanted = noun(tool.name);
  const pickId = (): string | undefined => {
    for (const [from, ids] of seen) if (from.includes(wanted)) return ids[0];
    return [...seen.values()][0]?.[0];
  };
  const schema = tool.inputSchema ?? {};
  return [{}, fill(schema, "valid", pickId, true), fill(schema, "valid", pickId, false), fill(schema, "edge", pickId, false), fill(schema, "invalid", pickId, false)];
}

/** Lists first so later calls can use the ids they return, destructive tools last, local tools after the Quiver's. */
function toolOrder(name: string): string {
  const rank = LOCAL_TOOLS.has(name) ? 5 : /^list_/.test(name) ? 0 : /^get_/.test(name) ? 1 : /^(delete|archive|forget|remove)/.test(name) ? 4 : 2;
  return `${rank}${name}`;
}

/** The checkout's own path, as tool results may show it (an error naming a missing file). */
let checkoutPaths: string[] = [];
const unrooted = (text: string | undefined): string | undefined => checkoutPaths.reduce((t, root) => t?.split(root).join("<checkout>"), text);

/** Every tool result in the run, with the checkout's path taken out so any checkout gives the same text. */
const toolResults = (req: Req | undefined): Part[] =>
  (req?.messages ?? []).flatMap((m) => m.content.filter((p) => p.type === "tool_result").map((p) => ({ type: p.type, id: p.id, name: p.name, output: unrooted(p.output), isError: p.isError })));

const CASE = (id: number, prompt: string, assertions: string[] = []) => ({ id, prompt, expected_output: "Probe expected.", assertions, files: [] });

// ---- the three parts ------------------------------------------------------------------------

interface Ctx { config: unknown; fixtureDir: string; plugin: unknown; adapters: string[] }

async function run(skill: string, ctx: Ctx, agent: Script, extra: Json = {}, graderReply?: string, record: Record_ = "all"): Promise<{ log: Req[]; result: unknown; error: string }> {
  const log: Req[] = [];
  const adapter = scripted(log, record, agent, graderReply);
  try {
    const result = await evalSkill(skill, { config: ctx.config, fixtureDir: ctx.fixtureDir, plugin: ctx.plugin, adapterFactory: () => adapter as never, ...extra } as never);
    return { log, result, error: "" };
  } catch (err) {
    return { log, result: null, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Calls each of one kind of tool (the Quiver's, or the skill's local ones) with every canned
 * input, one tool per turn, and hashes the results, the grader's view of the run (which shows the
 * Quiver writes) and the case result.
 */
async function toolRun(skill: string, ctx: Ctx, kind: "quiver" | "local", tools: Req["tools"]): Promise<string> {
  let last: Req | undefined;
  const queue = (tools ?? []).filter((t) => t.name !== "finish" && LOCAL_TOOLS.has(t.name) === (kind === "local")).sort((x, y) => toolOrder(x.name).localeCompare(toolOrder(y.name)));
  const agent: Script = (req, turn) => {
    last = req;
    const tool = queue.shift();
    if (!tool) return { calls: [finishCall(`t${turn}`)] };
    return { calls: inputsFor(tool, req, ctx.adapters).map((input, i) => ({ id: `t${turn}_${i}`, name: tool.name, input })) };
  };
  // One assertion, so the grader is asked and its request shows the run's Quiver writes.
  const { log, result, error } = await run(skill, ctx, agent, { cases: [CASE(1, "Fingerprint probe: call every tool.", ["Probe assertion one"])], maxTurns: TOOL_RUN_TURNS }, undefined, "grader");
  return sha({ results: toolResults(last), graderSaw: log.map((r) => unrooted(JSON.stringify(r.messages))), result, error });
}

/**
 * Part 2: what every tool the skill has returns. The Quiver tools run in a fresh fake Quiver, so
 * skills with the same Quiver tool definitions get the same results: those are run once per set.
 */
async function toolsPart(skill: string, ctx: Ctx, tools: Req["tools"], quiverCache: Map<string, string>): Promise<string> {
  const key = sha((tools ?? []).filter((t) => t.name !== "finish" && !LOCAL_TOOLS.has(t.name)));
  if (!quiverCache.has(key)) quiverCache.set(key, await toolRun(skill, ctx, "quiver", tools));
  return sha({ quiver: quiverCache.get(key), local: await toolRun(skill, ctx, "local", tools) });
}

const ASSERTIONS = ["Probe assertion one", "Probe assertion two", "Probe assertion three"];
const graded = (passes: boolean[], text = ASSERTIONS): string => JSON.stringify({ results: passes.map((pass, i) => ({ assertion: text[i], pass, reason: pass ? "ok" : "missing" })) });
const GRADER_REPLIES = [
  graded([true, true, true]),
  graded([true, false, true]),
  "not json at all",
  graded([true]),
  '{"results":[{"assertion":"Probe assertion one","pass":tr',
  `\`\`\`json\n${graded([true, true, false])}\n\`\`\``,
  `Here is the grade.\n${graded([false, true, true])}\nDone.`,
  graded([true, true, false], ["first", "second", "third"]),
  JSON.stringify({ results: ASSERTIONS.map((assertion) => ({ assertion, pass: true })) }),
  JSON.stringify({ results: ASSERTIONS.map((assertion) => ({ assertion, pass: "yes", reason: "" })) }),
  "",
];

const LOOP_SCRIPTS: Script[] = [
  () => ({ text: "A plain answer with no tool call." }),
  (_r, turn) => ({ calls: [turn === 1 ? finishCall("bad", { output: 5 }) : finishCall("good")] }),
  () => ({ text: "Text beside the call.", calls: [finishCall("one"), finishCall("two", { output: "second", headline: "", line: "" })] }),
  (_r, turn) => ({ calls: [finishCall(`never${turn}`, { output: 5 })] }),
];

/** Strips what differs by skill, so this part is the same for every skill. */
const harnessView = (log: Req[]): unknown => log.map(({ system: _s, tools: _t, ...rest }) => rest);

/** Part 3: the agent loop and the grading, run on one skill with synthetic cases. */
async function harnessPart(skill: string, ctx: Ctx): Promise<string> {
  const out: unknown[] = [];
  const writeThenFinish: Script = (req) => {
    const remember = (req.tools ?? []).find((t) => t.name === "remember");
    const write = remember ? [{ id: "w", name: "remember", input: Object.fromEntries(Object.entries(fill(remember.inputSchema ?? {}, "valid", () => undefined, false)).map(([k, v]) => [k, typeof v === "string" ? LONG : v])) }] : [];
    return { calls: [...write, finishCall("f", { output: "probe output", headline: "1 of 2", line: "probe line", decisions: [{ type: "yes_no", question: "Probe question?" }] })] };
  };
  for (const reply of GRADER_REPLIES) {
    const r = await run(skill, ctx, writeThenFinish, { cases: [CASE(1, "Fingerprint probe: grading.", ASSERTIONS)] }, reply);
    out.push({ reply, requests: harnessView(r.log), result: r.result, error: r.error });
  }
  for (const script of LOOP_SCRIPTS) {
    // Graded, so the grader's request shows what each loop ended with.
    const r = await run(skill, ctx, script, { cases: [CASE(2, "Fingerprint probe: the loop.", ASSERTIONS)] }, GRADER_REPLIES[0]);
    out.push({ requests: harnessView(r.log), result: r.result, error: r.error });
  }
  return sha(out);
}

export async function fingerprints(root: string, only?: string[]): Promise<Record<string, string>> {
  checkoutPaths = [...new Set([realpathSync(root), resolve(root)])].sort((a, b) => b.length - a.length);
  const plugin = resolvePluginPaths(root);
  const fixtureDir = join(root, "fixtures", "workspace");
  const workspace = treeHash(fixtureDir);
  const synthFiles = treeHash(join(root, "fixtures", "synth")).split("\n");
  const adaptersDir = join(root, "adapters");
  const adapters = existsSync(adaptersDir) ? readdirSync(adaptersDir).filter((n) => statSync(join(adaptersDir, n)).isDirectory()).sort() : [];
  // A placeholder key: the scripted adapters replace every provider, so it is never sent.
  const config = parseConfig({ models: { keys: { anthropic: "fingerprint-probe-no-network" } } });
  const ctx: Ctx = { config, fixtureDir, plugin, adapters };
  const all = (await listSkills(plugin)).filter((n) => n !== "conventions").sort();
  const skills = only && only.length ? [...only].sort() : all;
  const harness = all[0] ? await harnessPart(all[0], ctx) : "";
  const quiverCache = new Map<string, string>();
  const out: Record<string, string> = {};
  for (const skill of skills) {
    const sends = await run(skill, ctx, finishAtOnce);
    // Every tool any of the skill's cases sees (a case's remove_tools only takes some away).
    const seen = new Map<string, NonNullable<Req["tools"]>[number]>();
    for (const r of sends.log) for (const t of r.tools ?? []) if (!seen.has(t.name)) seen.set(t.name, t);
    const tools = await toolsPart(skill, ctx, [...seen.values()], quiverCache);
    const synth = synthFiles.filter((l) => l.startsWith(`${skill}-`)).join("\n");
    out[skill] = sha({ v: FINGERPRINT_VERSION, requests: sends.log, error: sends.error, workspace, synth, tools, harness });
  }
  return out;
}

/** Freezes the clock so the fake Quiver's dates and ids are the same on every run. */
function freezeClock(): void {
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

const invoked = process.argv[1] && resolve(process.argv[1]).endsWith(join("src", "release", "fingerprint-probe.ts"));
if (invoked) {
  freezeClock();
  fingerprints(process.cwd(), process.argv.slice(2))
    .then((skills) => process.stdout.write(`${JSON.stringify({ version: FINGERPRINT_VERSION, skills })}\n`))
    .catch((err: unknown) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    });
}

// The gateway half of the fingerprint probe: drives the commit's own `evalSkill` with scripted
// model replies, so nothing leaves the machine and no model is called.
import { evalSkill } from "../../eval/index.ts";
import { byToolOrder, firstInputs, LOCAL_TOOLS, matchingInputs, type Json, type Seen, type ToolDefLike } from "./inputs.ts";
import { sha, unrooted } from "./util.ts";

interface Part { type: string; id?: string; name?: string; input?: unknown; output?: string; isError?: boolean; text?: string }
export interface Req { purpose?: string; system?: string; tools?: ToolDefLike[]; messages?: { role: string; content: Part[] }[] }
interface Call { id: string; name: string; input: unknown }
type Reply = { text?: string; calls?: Call[] };
type Script = (req: Req, turn: number) => Reply;
/** Which requests a run keeps: all, only the grader's, or none. */
type Keep = "all" | "grader" | "none";

export interface Ctx {
  config: unknown;
  fixtureDir: string;
  plugin: unknown;
  adapters: string[];
}

/** Turns the tool run may take: two per tool, far more than any skill has. */
const TOOL_RUN_TURNS = 1000;
const LONG = "x".repeat(9000);

/** A provider adapter that records requests and answers from a script. */
function scripted(log: Req[], keep: Keep, agent: Script, graderReply = '{"results":[]}') {
  return {
    async complete(model: string, req: Req) {
      // A copy: the loop keeps adding to the same messages array.
      if (keep === "all" || (keep === "grader" && req.purpose === "eval-grade")) log.push(JSON.parse(JSON.stringify({ ...req, model })) as Req);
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
const CASE = (id: number, prompt: string, assertions: string[] = []) => ({ id, prompt, expected_output: "Probe expected.", assertions, files: [] });

async function run(skill: string, ctx: Ctx, agent: Script, extra: Json = {}, graderReply?: string, keep: Keep = "all"): Promise<{ log: Req[]; result: unknown; error: string }> {
  const log: Req[] = [];
  const adapter = scripted(log, keep, agent, graderReply);
  try {
    const result = await evalSkill(skill, { config: ctx.config, fixtureDir: ctx.fixtureDir, plugin: ctx.plugin, adapterFactory: () => adapter as never, ...extra } as never);
    return { log, result, error: "" };
  } catch (err) {
    return { log, result: null, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Every tool result in a run's messages, without the checkout's path. */
const toolResults = (req: Req | undefined): Seen[] =>
  (req?.messages ?? []).flatMap((m) => m.content.filter((p) => p.type === "tool_result").map((p) => ({ name: p.name ?? "", output: unrooted(p.output ?? ""), isError: Boolean(p.isError) })));

/** Part 1: every case once, with the agent finishing at once. The requests are what the evals send. */
export async function sends(skill: string, ctx: Ctx): Promise<{ log: Req[]; error: string }> {
  const { log, error } = await run(skill, ctx, finishAtOnce);
  return { log, error };
}

/**
 * Calls each of one kind of tool (the Quiver's, or the local ones) with the canned inputs: one
 * turn with the first inputs, then one with filters matching what came back. Hashes the results,
 * the grader's view of the run (which shows the Quiver writes) and the case result.
 */
async function toolRun(skill: string, ctx: Ctx, kind: "quiver" | "local", tools: ToolDefLike[]): Promise<string> {
  let last: Req | undefined;
  const queue = byToolOrder(tools.filter((t) => t.name !== "finish" && LOCAL_TOOLS.has(t.name) === (kind === "local"))).flatMap((tool) => [
    { tool, phase: "first" as const },
    { tool, phase: "matching" as const },
  ]);
  const agent: Script = (req, turn) => {
    last = req;
    for (let next = queue.shift(); next; next = queue.shift()) {
      const seen = toolResults(req);
      const inputs = next.phase === "first" ? firstInputs(next.tool, seen, ctx.adapters) : matchingInputs(next.tool, seen);
      if (inputs.length) return { calls: inputs.map((input, i) => ({ id: `t${turn}_${i}`, name: next.tool.name, input })) };
    }
    return { calls: [finishCall(`t${turn}`)] };
  };
  // One assertion, so the grader is asked and its request shows the run's Quiver writes.
  const { log, result, error } = await run(skill, ctx, agent, { cases: [CASE(1, "Fingerprint probe: call every tool.", ["Probe assertion one"])], maxTurns: TOOL_RUN_TURNS }, undefined, "grader");
  return sha({ results: toolResults(last), graderSaw: log.map((r) => unrooted(JSON.stringify(r.messages))), result, error });
}

/**
 * Part 2: what every tool the skill's gateway evals have returns. The Quiver tools run in a fresh
 * fake Quiver, so skills with the same Quiver tool definitions get the same results: those run
 * once per set.
 */
export async function toolsPart(skill: string, ctx: Ctx, tools: ToolDefLike[], cache: Map<string, string>): Promise<string> {
  const key = sha(tools.filter((t) => t.name !== "finish" && !LOCAL_TOOLS.has(t.name)));
  if (!cache.has(key)) cache.set(key, await toolRun(skill, ctx, "quiver", tools));
  return sha({ quiver: cache.get(key), local: await toolRun(skill, ctx, "local", tools) });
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

/** Part 3: the agent loop and the grading, run on one skill with synthetic cases. The same for every skill. */
export async function harnessPart(skill: string, ctx: Ctx): Promise<string> {
  const out: unknown[] = [];
  const writeThenFinish: Script = (req) => {
    const remember = (req.tools ?? []).find((t) => t.name === "remember");
    const input = remember ? Object.fromEntries(Object.entries(firstInputs(remember, [], [])[2] ?? {}).map(([k, v]) => [k, typeof v === "string" ? LONG : v])) : null;
    const write = input ? [{ id: "w", name: "remember", input }] : [];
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

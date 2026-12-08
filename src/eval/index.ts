// `artemis eval <skill>`: runs each prompt in the skill's evals/evals.json (with
// evals/quiver-overrides.json applied) through the gateway against the fixture workspace
// served by the fake Quiver, grades every assertion with the judge tier, and records the
// models, tokens and cost of the run.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { ArtemisConfig } from "../config.ts";
import { Gateway, type AdapterFactory } from "../gateway/index.ts";
import { agentLoop } from "../runner/loop.ts";
import { buildRegistry, type ToolRegistry } from "../runner/tools.ts";
import type { QuiverClient } from "../quiver/client.ts";
import { loadSkill, type PluginPaths, type Skill } from "../skills/loader.ts";
import { extractJson } from "../util/json.ts";
import { FakeQuiver, loadFixtureWorkspace } from "./fake-quiver.ts";
import { UNATTENDED_RULE } from "./unattended.ts";

export const EvalCaseSchema = z.object({
  id: z.number().int(),
  prompt: z.string().min(1),
  expected_output: z.string().default(""),
  assertions: z.array(z.string()).default([]),
  files: z.array(z.unknown()).default([]),
  /** Quiver tools this case runs without (a job that lacks a permission). Absent on most cases, which then parse as before. */
  remove_tools: z.array(z.string()).optional(),
});
export type EvalCase = z.infer<typeof EvalCaseSchema>;

export const EvalsFileSchema = z.object({ skill_name: z.string(), evals: z.array(EvalCaseSchema) });

export const OverridesSchema = z.object({
  skill_name: z.string(),
  /** A vendored case's whole expected output, when the upstream one contradicts the Quiver assertions. */
  expected_output: z.array(z.object({ id: z.number().int(), with: z.string().min(1) })).optional(),
  replace: z.array(z.object({ id: z.number().int(), assertion: z.string(), with: z.string() })).default([]),
  add: z.array(z.object({ id: z.number().int(), assertions: z.array(z.string()) })).default([]),
  new: z.array(EvalCaseSchema).default([]),
});
export type Overrides = z.infer<typeof OverridesSchema>;

/** Expected outputs, then replacements, then additions, then new evals appended. An override that matches nothing is an error. */
export function applyOverrides(evals: EvalCase[], overrides: Overrides | null): EvalCase[] {
  const out = evals.map((e) => ({ ...e, assertions: [...e.assertions] }));
  if (!overrides) return out;
  for (const x of overrides.expected_output ?? []) {
    const target = out.find((e) => e.id === x.id);
    if (!target) throw new Error(`quiver-overrides: expected_output targets missing eval ${x.id}`);
    target.expected_output = x.with;
  }
  for (const r of overrides.replace) {
    const target = out.find((e) => e.id === r.id);
    const idx = target?.assertions.indexOf(r.assertion) ?? -1;
    if (!target || idx < 0) throw new Error(`quiver-overrides: eval ${r.id} has no assertion "${r.assertion}"`);
    target.assertions[idx] = r.with;
  }
  for (const a of overrides.add) {
    const target = out.find((e) => e.id === a.id);
    if (!target) throw new Error(`quiver-overrides: add targets missing eval ${a.id}`);
    target.assertions.push(...a.assertions);
  }
  for (const n of overrides.new) {
    if (out.some((e) => e.id === n.id)) throw new Error(`quiver-overrides: new eval id ${n.id} already exists`);
    out.push({ ...n, assertions: [...n.assertions] });
  }
  return out;
}

export function loadEvalCases(skillDir: string): EvalCase[] {
  const file = join(skillDir, "evals", "evals.json");
  if (!existsSync(file)) throw new Error(`no evals/evals.json in ${skillDir}`);
  const evals = EvalsFileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const ovFile = join(skillDir, "evals", "quiver-overrides.json");
  const overrides = existsSync(ovFile) ? OverridesSchema.parse(JSON.parse(readFileSync(ovFile, "utf8"))) : null;
  return applyOverrides(evals.evals, overrides);
}

export interface AssertionResult {
  assertion: string;
  pass: boolean;
  reason: string;
}

export interface CaseResult {
  id: number;
  results: AssertionResult[];
  error?: string;
}

/** What a run cost: every model that answered, the tokens and the dollars. */
export interface Receipt {
  models: string[];
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface SkillEvalResult {
  skill: string;
  cases: CaseResult[];
  costUsd: number;
  receipt: Receipt;
  passed: boolean;
}

export function emptyReceipt(): Receipt {
  return { models: [], inputTokens: 0, outputTokens: 0, costUsd: 0 };
}

export function addReceipts(a: Receipt, b: Receipt): Receipt {
  return {
    models: [...new Set([...a.models, ...b.models])].sort(),
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    costUsd: a.costUsd + b.costUsd,
  };
}

/** A case passes only when the run did not error and every assertion passed. */
export function casePassed(c: CaseResult): boolean {
  return !c.error && c.results.every((a) => a.pass);
}

const GradeSchema = z.object({ results: z.array(z.object({ assertion: z.string(), pass: z.boolean(), reason: z.string().default("") })) });

const EVAL_SCOPES = ["quiver.read", "quiver.saveArtifact", "quiver.saveContent", "quiver.research", "quiver.tasks", "quiver.logPerformance", "quiver.metrics", "quiver.memory"];

/** Scopes a skill's eval gets only when its `artemis-quiver-tools` names the tool. */
const OPT_IN_SCOPES: readonly (readonly [tool: string, scope: string])[] = [
  ["propose_context_update", "quiver.propose"],
  ["save_gtm_snapshot", "quiver.snapshots"],
];

/**
 * The scopes a skill's eval runs with: EVAL_SCOPES, plus each opt-in scope whose tool the skill's
 * `artemis-quiver-tools` names (as the agent grants quiver.propose only to jobs and skills that
 * ask). Every other skill gets exactly EVAL_SCOPES.
 */
export function evalScopes(skill: Pick<Skill, "contract">): readonly string[] {
  const asked = OPT_IN_SCOPES.filter(([tool]) => skill.contract.quiverTools?.includes(tool)).map(([, scope]) => scope);
  return asked.length ? [...EVAL_SCOPES, ...asked] : EVAL_SCOPES;
}

/** The tools one eval case runs with: the skill's eval scopes, minus the case's `remove_tools`. */
export async function evalRegistry(skill: Skill, quiver: QuiverClient, c: Pick<EvalCase, "remove_tools">, plugin?: PluginPaths): Promise<ToolRegistry> {
  return buildRegistry({ scopes: evalScopes(skill), quiver, skill, ...(plugin ? { plugin } : {}), ...(c.remove_tools ? { exclude: c.remove_tools } : {}) });
}

export interface EvalOptions {
  config: ArtemisConfig;
  fixtureDir: string;
  plugin?: PluginPaths;
  adapterFactory?: AdapterFactory;
  maxTurns?: number;
  /** Cases to run instead of the skill's own evals (sealed cases). */
  cases?: EvalCase[];
}

export async function evalSkill(skillName: string, opts: EvalOptions): Promise<SkillEvalResult> {
  const skill = await loadSkill(skillName, opts.plugin);
  const conventions = (await loadSkill("conventions", opts.plugin)).body;
  const cases = opts.cases ?? loadEvalCases(skill.dir);
  const base = loadFixtureWorkspace(opts.fixtureDir);
  // The fake serves the Scorecard tools only in a workspace with a snapshot list.
  const ws = evalScopes(skill).includes("quiver.snapshots") ? { ...base, gtmSnapshots: base.gtmSnapshots ?? [] } : base;
  const gateway = new Gateway({ config: opts.config, ...(opts.adapterFactory ? { adapterFactory: opts.adapterFactory } : {}) });
  const results: CaseResult[] = [];
  for (const c of cases) {
    const fake = new FakeQuiver(ws);
    const quiver = await fake.connect();
    try {
      const registry = await evalRegistry(skill, quiver, c, opts.plugin);
      const system = [
        `You are running an Artemis plugin skill. The Quiver tools are connected. Answer the message by following the skill. This run is unattended: no person will answer, so follow the conventions' section 11a (Unattended runs). ${UNATTENDED_RULE}`,
        `# Conventions\n\n${conventions}`,
        `# Skill: ${skill.name}\n\n${skill.body}`,
      ].join("\n\n---\n\n");
      const loop = await agentLoop({ gateway, registry, system, user: c.prompt, maxTurns: opts.maxTurns ?? 20 });
      const transcript = [
        `Tool calls in order: ${quiver.calls.join(", ") || "none"}`,
        `Quiver writes: ${JSON.stringify(fake.writes.map((w) => ({ tool: w.tool, args: w.args })), null, 1)}`,
        `Decisions passed to finish: ${JSON.stringify(loop.finish.decisions)}`,
        `Final output:\n${loop.finish.output}`,
      ].join("\n\n");
      results.push({ id: c.id, results: await grade(gateway, c, transcript) });
    } catch (err) {
      results.push({ id: c.id, results: c.assertions.map((a) => ({ assertion: a, pass: false, reason: "run failed" })), error: err instanceof Error ? err.message : String(err) });
    } finally {
      await quiver.close();
    }
  }
  const passed = results.every(casePassed);
  const receipt: Receipt = {
    models: [...new Set(gateway.traces.map((t) => t.model))].sort(),
    inputTokens: gateway.tokens.input,
    outputTokens: gateway.tokens.output,
    costUsd: gateway.costUsd,
  };
  return { skill: skillName, cases: results, costUsd: gateway.costUsd, receipt, passed };
}

async function grade(gateway: Gateway, c: EvalCase, transcript: string): Promise<AssertionResult[]> {
  if (c.assertions.length === 0) return [];
  const res = await gateway.complete({
    tier: "judge",
    purpose: "eval-grade",
    system:
      'You grade a skill run against plain-English assertions. For each assertion decide pass or fail from the transcript alone and give a one-line reason. Reply with JSON only: {"results":[{"assertion":"","pass":true,"reason":""}]}',
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: `Prompt: ${c.prompt}\n\nExpected: ${c.expected_output}\n\nAssertions:\n${c.assertions.map((a, i) => `${i + 1}. ${a}`).join("\n")}\n\nTranscript:\n${transcript}` }],
      },
    ],
    maxTokens: 2048,
  });
  const graded = GradeSchema.parse(extractJson(res.text)).results;
  return c.assertions.map((assertion, i) => {
    const g = graded.find((r) => r.assertion === assertion) ?? graded[i];
    return { assertion, pass: g?.pass ?? false, reason: g?.reason ?? "not graded" };
  });
}

export function formatEvalResult(r: SkillEvalResult): string {
  const t = r.receipt;
  const lines = [`${r.passed ? "PASS" : "FAIL"} ${r.skill} ($${r.costUsd.toFixed(4)}, ${t.inputTokens} in / ${t.outputTokens} out, ${t.models.join(", ") || "no model calls"})`];
  for (const c of r.cases) {
    lines.push(`  eval ${c.id}${c.error ? ` error: ${c.error}` : ""}`);
    for (const a of c.results) lines.push(`    ${a.pass ? "pass" : "FAIL"} ${a.assertion}${a.pass ? "" : ` (${a.reason})`}`);
  }
  return lines.join("\n");
}

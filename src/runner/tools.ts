// The tools the model may call during an eval run: the Quiver tools the eval scopes allow,
// reading the skill's own files and adapters, and finish. Ported from artemis-agent and trimmed
// to what `artemis eval` needs: no Treg, GitHub or page-fetch tools, no outbound actions.
import { z } from "zod";
import { errorMessage } from "../errors.ts";
import type { ToolCall, ToolDef } from "../gateway/types.ts";
import type { QuiverClient } from "../quiver/client.ts";
import { quiverToolsForScopes } from "../quiver/tools.ts";
import { listSkillReferences, loadAdapter, readSkillFile, type PluginPaths, type Skill } from "../skills/loader.ts";

export const FinishSchema = z.object({
  output: z.string().default(""),
  nothing_new: z.boolean().default(false),
  artifact_id: z.string().optional(),
  artifact_url: z.string().optional(),
  headline: z.string().default(""),
  line: z.string().default(""),
  noted: z
    .array(z.object({ metric: z.string(), value: z.number(), source: z.string().optional(), slug: z.string().optional() }))
    .default([]),
  produced: z
    .array(z.object({ kind: z.enum(["artifact", "decision", "content", "research", "task"]), id: z.string().optional(), url: z.string().optional() }))
    .default([]),
  decisions: z
    .array(
      z.object({
        type: z.enum(["yes_no", "pick_one", "answer", "yes_with_changes"]),
        question: z.string().min(1),
        summary: z.string().optional(),
        recommend: z.string().optional(),
        reason: z.string().optional(),
        options: z.array(z.string()).optional(),
        evidence_url: z.string().optional(),
        artifact_id: z.string().optional(),
        action: z.object({ skill: z.string(), params: z.record(z.string(), z.unknown()).default({}) }).optional(),
      }),
    )
    .default([]),
});
export type FinishPayload = z.infer<typeof FinishSchema>;

const FINISH_DEF: ToolDef = {
  name: "finish",
  description:
    "End the run. Pass the deliverable (markdown) as output, the Quiver artifact id you saved, the finding headline (a count or pass ratio) and line, noted metrics, and the decisions this run should raise. Code scores the output and creates the decisions; never call create_decision yourself. Set nothing_new for a recurring run with nothing above its threshold.",
  inputSchema: {
    type: "object",
    properties: {
      output: { type: "string" },
      nothing_new: { type: "boolean" },
      artifact_id: { type: "string" },
      artifact_url: { type: "string" },
      headline: { type: "string" },
      line: { type: "string" },
      noted: {
        type: "array",
        items: {
          type: "object",
          properties: { metric: { type: "string" }, value: { type: "number" }, source: { type: "string" }, slug: { type: "string" } },
          required: ["metric", "value"],
        },
      },
      produced: {
        type: "array",
        items: { type: "object", properties: { kind: { type: "string" }, id: { type: "string" }, url: { type: "string" } }, required: ["kind"] },
      },
      decisions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["yes_no", "pick_one", "answer", "yes_with_changes"] },
            question: { type: "string" },
            summary: { type: "string" },
            recommend: { type: "string" },
            reason: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            evidence_url: { type: "string" },
            artifact_id: { type: "string" },
            action: { type: "object", properties: { skill: { type: "string" }, params: { type: "object" } }, required: ["skill"] },
          },
          required: ["type", "question"],
        },
      },
    },
    required: ["output", "headline", "line"],
  },
};

type Handler = (input: Record<string, unknown>) => Promise<unknown>;

export interface ToolResult {
  output: string;
  isError: boolean;
}

const MAX_RESULT_CHARS = 24_000;

export class ToolRegistry {
  readonly defs: ToolDef[] = [];
  private readonly handlers = new Map<string, Handler>();
  finished: FinishPayload | undefined;
  constructor() {
    this.add(FINISH_DEF, async (input) => {
      this.finished = FinishSchema.parse(input);
      return { ok: true };
    });
  }

  add(def: ToolDef, handler: Handler): void {
    if (this.handlers.has(def.name)) return;
    this.defs.push(def);
    this.handlers.set(def.name, handler);
  }

  names(): string[] {
    return this.defs.map((d) => d.name);
  }

  async execute(call: ToolCall): Promise<ToolResult> {
    const handler = this.handlers.get(call.name);
    if (!handler) return { output: `unknown tool ${call.name}; available: ${this.names().join(", ")}`, isError: true };
    try {
      const result = await handler(call.input);
      const text = typeof result === "string" ? result : JSON.stringify(result);
      return { output: text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}\n[truncated]` : text, isError: false };
    } catch (err) {
      if (["AuthError", "QuiverUnreachableError", "SpendCapError"].includes((err as Error).name)) throw err;
      return { output: errorMessage(err), isError: true };
    }
  }
}

export interface RegistryOptions {
  scopes: readonly string[];
  quiver: QuiverClient;
  skill: Skill;
  plugin?: PluginPaths;
  /** Quiver tools left out even when the scopes grant them (an eval case's remove_tools). */
  exclude?: readonly string[];
}

export async function buildRegistry(opts: RegistryOptions): Promise<ToolRegistry> {
  const reg = new ToolRegistry();
  const allowed = new Set(quiverToolsForScopes(opts.scopes));
  for (const tool of await opts.quiver.listTools()) {
    if (!allowed.has(tool.name) || opts.exclude?.includes(tool.name)) continue;
    reg.add({ name: tool.name, description: tool.description, inputSchema: stripSchema(tool.inputSchema) }, (input) =>
      opts.quiver.call(tool.name, input),
    );
  }

  reg.add(
    {
      name: "read_skill_file",
      description: `Read a file from this skill's folder, e.g. references/<deliverable>-template.md. Files: ${(await listSkillReferences(opts.skill)).map((f) => `references/${f}`).join(", ") || "none"}.`,
      inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
    },
    async (input) => readSkillFile(opts.skill, String(input["path"] ?? "")),
  );
  reg.add(
    {
      name: "load_adapter",
      description: "Read an adapter skill (e.g. analytics-posthog, treg) to learn how a category's operations map onto a tool.",
      inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
    },
    async (input) => (await loadAdapter(String(input["name"] ?? ""), opts.plugin)).body,
  );
  return reg;
}

function stripSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _schema, ...rest } = schema;
  return rest;
}

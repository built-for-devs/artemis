// Dev tool: canned answers for the fake `ai-engines` MCP server. It stands in for the assistant
// APIs a workspace reaches with its own model keys (adapters/ai-visibility-artemis, "API path"),
// which an eval run cannot call. The engines with a key are the ones named in the workspace's
// integrations["ai-visibility"].fields.engines; any other engine answers 401, as a missing key does.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { answerFor } from "./fake-treg.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

/** What one call costs, so a run can estimate its spend before the first call. */
export const ENGINE_CALL_USD = 0.02;

/** An engine name and its maker's key are the same engine (adapters/ai-visibility-artemis: `chatgpt` and `openai` both call OpenAI). */
const KEY_NAMES: Record<string, string> = { chatgpt: "openai", claude: "anthropic", gemini: "google", grok: "xai" };
const keyName = (engine: string): string => KEY_NAMES[engine] ?? engine;

/** The engines the workspace holds a model key for. */
export function keyedEngines(ws: Workspace): string[] {
  const entry = ws.integrations["ai-visibility"] as Row | undefined;
  const fields = (entry?.["fields"] as Row | undefined) ?? {};
  return String(fields["engines"] ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function askEngine(ws: Workspace, args: Row, brands: string[]): Row {
  const engine = String(args["engine"] ?? "").trim().toLowerCase();
  const prompt = String(args["prompt"] ?? "").trim();
  if (!engine || !prompt) bad("engine and prompt are required.");
  const keys = keyedEngines(ws);
  if (!keys.map(keyName).includes(keyName(engine))) bad(`401: no model key for '${engine}'. Engines with a key: ${keys.join(", ") || "none"}.`);
  // The engine is part of the question, so two engines can answer the same prompt differently.
  const a = answerFor(prompt, brands, keyName(engine));
  return { engine, answer_text: a.text, citations: a.sources.map((s) => s["url"]), cost_usd: ENGINE_CALL_USD };
}

export const AI_ENGINE_OPERATIONS: Record<string, (ws: Workspace, args: Row, brands: string[]) => Row> = { ask_engine: askEngine };

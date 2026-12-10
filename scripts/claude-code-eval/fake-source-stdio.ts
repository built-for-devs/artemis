// Dev tool: one fake source MCP server (`analytics`, `search-console`, `crm`, `ai-engines` or `tracker`) for
// `claude -p` evals, like the fake Treg. It exposes the source's operations (see fake-sources.ts)
// with answers drawn from the eval workspace, and appends every call to the same JSON-lines log as
// the fake Quiver, with tool names prefixed by the source ("analytics.", "crm.").
//
// Env:
//   SOURCE_KIND            one of SOURCE_KINDS (required)
//   SOURCE_CALL_LOG        JSON-lines file to append calls to (required)
//   QUIVER_WORKSPACE_FILE  the eval's workspace (required; the answers come from it)
//   SOURCE_BRANDS          comma-separated brand then competitor names the ai-engines answers mention
import { appendFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { loadWorkspaceFile } from "../../src/eval/fake-quiver-workspace.ts";
import { ENGINE_CALL_USD } from "./fake-ai-engines.ts";
import { answerSource, SOURCE_KINDS, type SourceKind } from "./fake-sources.ts";
import { cutText, MAX_LOGGED_RESULT } from "./log-text.ts";

const day = { type: "string", description: "ISO 8601 calendar day, e.g. 2026-11-01 (inclusive)" };
const str = { type: "string" };

const TOOLS: Record<SourceKind, { name: string; description: string; inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[] } }[]> = {
  analytics: [
    {
      name: "query_events",
      description: "analytics adapter query_events: counts of one event over a date range. Returns { rows: [ { period, breakdown, events, users } ], total_events, total_users }.",
      inputSchema: {
        type: "object",
        properties: {
          event: str, from: day, to: day,
          interval: { type: "string", enum: ["day", "week", "month"] },
          breakdown: { type: "string", description: "event property to break down by, e.g. $referring_domain or $utm_source" },
          filters: { type: "array", items: { type: "object", properties: { property: str, op: { type: "string", enum: ["eq", "neq", "contains"] }, value: str } } },
        },
        required: ["event", "from", "to"],
      },
    },
    {
      name: "funnel",
      description: "analytics adapter funnel: users reaching each step in order. Returns { steps: [ { event, users, from_previous, from_first } ] }, rates 0 to 1.",
      inputSchema: { type: "object", properties: { steps: { type: "array", items: str, minItems: 2, maxItems: 10 }, from: day, to: day, window_days: { type: "number" } }, required: ["steps", "from", "to"] },
    },
    {
      name: "page_results_by_utm",
      description: "analytics adapter page_results_by_utm: sessions by landing page and UTM values, with goal events. Returns { rows: [ { page, utm_source, utm_medium, utm_campaign, utm_content, sessions, users, goal_events } ] }.",
      inputSchema: { type: "object", properties: { from: day, to: day, utm_source: str, utm_medium: str, utm_campaign: str, utm_content: str, goal_event: str }, required: ["from", "to"] },
    },
  ],
  "search-console": [
    {
      name: "get_queries",
      description: "search-console adapter get_queries: search queries for the property. Returns { rows: [ { query, clicks, impressions, ctr, position } ] }; ctr 0 to 1, position 1 is the top result.",
      inputSchema: { type: "object", properties: { site: str, from: day, to: day, page: str, limit: { type: "number" } }, required: ["from", "to"] },
    },
    {
      name: "get_pages",
      description: "search-console adapter get_pages: pages for the property. Returns { rows: [ { page, clicks, impressions, ctr, position } ] }.",
      inputSchema: { type: "object", properties: { site: str, from: day, to: day, query: str, limit: { type: "number" } }, required: ["from", "to"] },
    },
    {
      name: "get_positions",
      description: "search-console adapter get_positions: average position per query and page. Returns { rows: [ { query, page, position, clicks, impressions } ] }; a query with no rows returns none.",
      inputSchema: { type: "object", properties: { site: str, from: day, to: day, queries: { type: "array", items: str } }, required: ["from", "to", "queries"] },
    },
  ],
  crm: [
    {
      name: "list_by_stage",
      description: "crm adapter list_by_stage: records at one stage. Returns { records: [ { id, kind, email, domain, name, stage, url, attributes } ], next_cursor }; attributes holds the CRM's other fields, null where empty.",
      inputSchema: { type: "object", properties: { kind: { type: "string", enum: ["contact", "company"] }, stage: str, limit: { type: "number", description: "default 50" }, cursor: str }, required: ["kind", "stage"] },
    },
    {
      name: "find",
      description: "crm adapter find: records matching an email, domain or name exactly. Returns { matches: [ { id, kind, email, domain, name, stage, url, attributes } ] }.",
      inputSchema: { type: "object", properties: { kind: { type: "string", enum: ["contact", "company"] }, email: str, domain: str, name: str }, required: ["kind"] },
    },
  ],
  "ai-engines": [
    {
      name: "ask_engine",
      description: `Ask one assistant one prompt with the workspace's own model key, web search on. Paid: $${ENGINE_CALL_USD.toFixed(2)} a call. Returns { engine, answer_text, citations, cost_usd }. An engine with no key answers 401.`,
      inputSchema: { type: "object", properties: { engine: { type: "string", description: "an engine named in the ai-visibility integration's engines field" }, prompt: str }, required: ["engine", "prompt"] },
    },
  ],
  tracker: [
    {
      name: "find_issue",
      description: "tracker adapter find_issue: issues whose title or body contain every word of the query. Returns { issues: [ { id, key, title, state, url } ] }, an empty list when none.",
      inputSchema: { type: "object", properties: { query: str, state: { type: "string", enum: ["open", "closed", "any"], description: "default any" }, limit: { type: "number", description: "default 20" } }, required: ["query"] },
    },
    {
      name: "get_status",
      description: "tracker adapter get_status: one issue by id or key. Returns { id, key, title, state, status_name, assignee, updated_at, url }; state is open, in_progress, done or canceled.",
      inputSchema: { type: "object", properties: { id: str }, required: ["id"] },
    },
  ],
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    process.stderr.write(`fake-source-stdio: ${name} is required\n`);
    process.exit(2);
  }
  return value;
}

async function main(): Promise<void> {
  const wanted = requireEnv("SOURCE_KIND");
  const kind = SOURCE_KINDS.find((k) => k === wanted);
  if (!kind) {
    process.stderr.write(`fake-source-stdio: SOURCE_KIND must be one of ${SOURCE_KINDS.join(", ")}, not ${wanted}\n`);
    process.exit(2);
  }
  const brands = (process.env["SOURCE_BRANDS"] ?? "").split(",").filter(Boolean);
  const logFile = requireEnv("SOURCE_CALL_LOG");
  const ws = loadWorkspaceFile(requireEnv("QUIVER_WORKSPACE_FILE"));
  let seq = 0;
  const server = new Server({ name: kind, version: "0.0.0-fake" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS[kind] }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const args = (req.params.arguments ?? {}) as Record<string, unknown>;
    let res: { isError: boolean; text: string };
    try {
      const ans = answerSource(kind, req.params.name, args, ws, brands);
      res = { isError: ans.isError, text: typeof ans.body === "string" ? ans.body : JSON.stringify(ans.body) };
    } catch (err) {
      res = { isError: true, text: err instanceof Error ? err.message : String(err) };
    }
    seq += 1;
    try {
      appendFileSync(logFile, `${JSON.stringify({ seq: 20_000 + seq, at: new Date().toISOString(), tool: `${kind}.${req.params.name}`, args, ok: !res.isError, result: cutText(res.text, MAX_LOGGED_RESULT) })}\n`);
    } catch (err) {
      process.stderr.write(`fake-source-stdio: could not write call log: ${err instanceof Error ? err.message : String(err)}\n`);
    }
    return { ...(res.isError ? { isError: true } : {}), content: [{ type: "text" as const, text: res.text }] };
  });
  await server.connect(new StdioServerTransport());
}

main().catch((err) => {
  process.stderr.write(`fake-source-stdio: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});

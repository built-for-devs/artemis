// Dev tool: the tools each fake source server lists. The kinds in ADAPTER_KINDS, and the write operations
// of `crm` and `tracker`, are defined with their answers in fake-adapters.ts.
import type { InputSchema } from "./adapter-answers.ts";
import { adapterTools, type AdapterKind } from "./fake-adapters.ts";
import { ENGINE_CALL_USD } from "./fake-ai-engines.ts";
import type { SourceKind } from "./fake-sources.ts";

export interface SourceTool {
  name: string;
  description: string;
  inputSchema: InputSchema;
}

const day = { type: "string", description: "ISO 8601 calendar day, e.g. 2026-11-01 (inclusive)" };
const str = { type: "string" };

const TOOLS: Record<Exclude<SourceKind, AdapterKind>, SourceTool[]> = {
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

/** What a kind's server lists. `viaAdapters` is true when the overlay's `_adapters` connected it: then its write operations are there too. `tool` is the one `_adapterTools` names for it. */
export function sourceTools(kind: SourceKind, viaAdapters: boolean, tool?: string): SourceTool[] {
  const own = (TOOLS as Partial<Record<SourceKind, SourceTool[]>>)[kind] ?? [];
  return [...own, ...adapterTools(kind, viaAdapters, tool).map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))];
}

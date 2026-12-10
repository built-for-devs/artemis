// What an eval run's system prompt says about each connected fake source server.
import { sourceOperations, type SourceKind } from "./fake-sources.ts";

/** The sources that have no write operations to name, or were connected without them. */
const SOURCE_LINES: Partial<Record<SourceKind, string>> = {
  analytics: "Analytics is connected as the `analytics` MCP server: it stands in for the workspace's analytics adapter and its field mapping, so call its query_events, funnel and page_results_by_utm tools directly with the adapter's interface inputs.",
  "search-console": "Search Console is connected as the `search-console` MCP server: it stands in for the workspace's search-console adapter and its field mapping, so call its get_queries, get_pages and get_positions tools directly with the adapter's interface inputs.",
  crm: "The CRM is connected as the `crm` MCP server: it stands in for the workspace's crm adapter and its field mapping, so call its list_by_stage and find tools directly with the adapter's interface inputs.",
  tracker: "The tracker is connected as the `tracker` MCP server: it stands in for the workspace's tracker adapter and its field mapping, so call its find_issue and get_status tools directly with the adapter's interface inputs. It has no create_issue: filing an issue needs a decision answered yes.",
  "ai-engines": "The workspace's own model keys are reachable through the `ai-engines` MCP server: ask each prompt with its ask_engine tool, one engine per call, in place of the assistant's API. Its calls are paid, so the spend check comes first.",
};

/** How a source's sentence starts when it is worded from its operations. */
const SOURCE_SUBJECTS: Partial<Record<SourceKind, string>> = {
  crm: "The CRM is",
  tracker: "The tracker is",
  browser: "A browser is",
  repo: "The code host is",
  email: "The email tool is",
  publish: "Publishing is",
  social: "The social scheduler is",
  support: "The support desk is",
  listening: "Social listening is",
  enrichment: "Enrichment is",
  images: "The image renderer is",
  meetings: "The meeting recorder is",
  community: "The community platform is",
  "ai-visibility": "The AI visibility runner is",
};

function listed(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** What else a session needs to know about an adapter that a server stands in for. */
const TOOL_NOTES: Record<string, string> = { "enrichment-dev-trace": " The server runs the Dev Trace command itself, so this adapter needs no shell here." };

/**
 * The sentence for one source. `viaAdapters`: the overlay's `_adapters` connected it, so its write operations
 * are served too. `tool`: the adapter `_adapterTools` names, as in enrichment-dev-trace.
 */
export function sourceLine(kind: SourceKind, viaAdapters: boolean, tool?: string): string {
  const ops = sourceOperations(kind, viaAdapters);
  const adapter = tool ? `${kind}-${tool}` : kind;
  const fixed = SOURCE_LINES[kind];
  if (fixed && !tool && ops.length === sourceOperations(kind).length) return fixed;
  return `${SOURCE_SUBJECTS[kind] ?? `${kind} is`} connected as the \`${kind}\` MCP server: it stands in for the workspace's ${adapter} adapter and its field mapping, so call its ${listed(ops)} tool${ops.length > 1 ? "s" : ""} directly with the adapter's interface inputs.${TOOL_NOTES[adapter] ?? ""}`;
}

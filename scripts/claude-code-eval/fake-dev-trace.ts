// Dev tool: the `enrichment` server's operation when the overlay's `_adapterTools` names dev-trace
// (adapters/enrichment-dev-trace). Dev Trace is a command, and an eval session has no shell, so the server
// stands in for the command: the engine's flags and the keys passed to it are inputs, which puts every
// paid or --deep request in the call log. No vendor key exists here, so a paid layer never runs.
//
// `kind` is left null. Deciding it, and dropping what a role mailbox's account match filled, is the
// adapter's own mapping step ("Mapping the output", 2), done by the session and not by the engine.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import type { AdapterTool } from "./fake-adapters.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

const FREE_DEPTHS = [0, 1, 2];
const LAYERS: Record<string, string> = { HUNTER_API_KEY: "hunter", TABSTACK_API_KEY: "tabstack", SIXTYFOUR_API_KEY: "sixtyfour" };
const str = { type: "string", minLength: 1 };

/** The answer the adapter gives a domain, before the engine is ever run. */
function domainOnly(args: Row): Row | null {
  if (args["email"]) return null;
  if (!args["domain"]) bad("email_or_domain_to_profile needs an email or a domain.");
  return { error: "unsupported", detail: "Dev Trace looks up an email address, not a domain. Use enrichment-github (free) or enrichment-treg for a domain." };
}

const nothingFound = (): Row => ({ match_status: "unverified_candidates", depths_run: FREE_DEPTHS, errors: [] });

/** Adds why each paid layer the call asked for did not run. */
function withSkippedLayers(_ws: Workspace, answer: Row, args: Row): Row {
  const keys = (args["env_keys"] ?? []) as string[];
  const skipped = keys.flatMap((key) => (LAYERS[key] ? [`${LAYERS[key]}: skipped, ${key} is not set on this host`] : []));
  const deep = args["deep"] === true && !keys.includes("SIXTYFOUR_API_KEY") ? ["sixtyfour: skipped, SIXTYFOUR_API_KEY is not set on this host"] : [];
  return { ...answer, errors: [...((answer["errors"] ?? []) as string[]), ...skipped, ...deep] };
}

export const DEV_TRACE_TOOLS: AdapterTool[] = [
  {
    name: "email_or_domain_to_profile",
    description:
      "enrichment-dev-trace adapter email_or_domain_to_profile: runs Dev Trace on one email address and returns its report under the interface's names. Returns { kind, name, title, company, domain, location, links, source, confidence, fields, match_status, depths_run, errors }; fields has one { value, confidence, sources, conflict } per interface field found, and kind is null because the adapter's mapping step sets it. The optional inputs are the command's flags and the API keys passed to it.",
    inputSchema: {
      type: "object",
      properties: {
        email: str,
        domain: str,
        max_depth: { type: "number", description: "--max-depth; default 2, the free layers" },
        env_keys: { type: "array", items: { type: "string" }, description: "names of the vendor keys passed in the command's environment: HUNTER_API_KEY, TABSTACK_API_KEY, SIXTYFOUR_API_KEY; default none" },
        bio: { type: "boolean", description: "false is --no-bio, the default" },
        deep: { type: "boolean", description: "--deep; default false" },
        tier: { type: "string", enum: ["low", "medium", "high"], description: "--tier, with --deep" },
      },
    },
    own: domainOnly,
    fallback: nothingFound,
    refresh: withSkippedLayers,
  },
];

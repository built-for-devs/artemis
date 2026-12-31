// Fake Quiver tools for the workspace's library: context, research, artifacts and rubrics,
// competitors, sessions and the integrations config. Arguments and results follow Quiver
// Hosted's mcp/tools/{context,research,artifacts,rubrics,competitors,sessions,integrations}.ts.
import { z } from "zod";
import { artifactTools } from "./fake-quiver-artifacts.ts";
import { campaignRef, contains, fail, hasAuthorVoices, iso, resolveCampaignId, type Row, type StoreCtx, type ToolSpec } from "./fake-quiver-types.ts";

const CONTEXT_FIELDS = [
  "positioningStatement", "productCategory", "businessModel", "icpDefinition", "coreProblem", "messagingPillars",
  "keyDifferentiators", "competitiveLandscape", "whyAlternativesFallShort", "customerLanguage", "proofPoints",
  "activeHypotheses", "brandVoice", "wordsToUse", "wordsToAvoid", "audiences", "objections", "switchingDynamics",
  "learnings", "aiVisibility",
];
/** The fields this workspace's Quiver knows: one from before author voices has no `authorVoices`. */
const contextFields = (ctx: StoreCtx): string[] => (hasAuthorVoices(ctx) ? [...CONTEXT_FIELDS, "authorVoices"] : CONTEXT_FIELDS);
const SOURCE_TYPES = ["call", "interview", "survey", "review", "forum", "support_ticket", "social", "common_room", "other"];
const CONTACT_STAGES = ["prospect", "customer", "churned", "never_converted"];
const THEMES = ["pricing", "onboarding", "competitor_mention", "feature_gap", "messaging", "icp_fit", "other"];
const SURFACES = ["homepage", "pricing", "features", "docs", "changelog", "blog", "careers", "other"] as const;
const opt = () => z.string().optional();

/** A context field kept as a list of rows with a slug, or as a map keyed by slug, read as the list. */
function slugRows(raw: unknown): Row[] {
  if (Array.isArray(raw)) return raw as Row[];
  if (raw && typeof raw === "object") return Object.entries(raw as Record<string, Row>).map(([slug, a]) => ({ slug, ...a }));
  return [];
}

export function audienceList(context: Row): Row[] {
  return slugRows(context["audiences"]);
}

/** What get_context and a slugless get_author_voice show of each author voice. */
function authorVoiceSummaries(context: Row): Row[] {
  return slugRows(context["authorVoices"]).map((v) => ({ slug: v["slug"], name: v["name"], role: v["role"] ?? null }));
}

export function visibilitySets(context: Row): Row[] {
  const raw = context["aiVisibility"] as Row | Row[] | null | undefined;
  if (Array.isArray(raw)) return raw;
  return Array.isArray(raw?.["sets"]) ? (raw["sets"] as Row[]) : [];
}

function authorVoiceTool(active: () => Row): ToolSpec {
  return {
    description: "Read one author voice from the context by its slug: how one named person writes, on top of the company's brand voice. Without a slug, lists every author voice's slug, name and role.",
    input: z.object({ slug: z.string().trim().max(64).optional() }),
    handler: (a) => {
      const context = active();
      if (!a["slug"]) return authorVoiceSummaries(context);
      const list = slugRows(context["authorVoices"]);
      return (
        list.find((v) => String(v["slug"]).toLowerCase() === String(a["slug"]).toLowerCase()) ??
        fail(`No author voice '${String(a["slug"])}'. Known: ${list.length ? list.map((v) => v["slug"]).join(", ") : "none; propose one with propose_context_update"}.`)
      );
    },
  };
}

function contextTools(ctx: StoreCtx): Record<string, ToolSpec> {
  const active = (): Row => {
    if (Object.keys(ctx.ws.context).length === 0) fail("No active context version found. Complete onboarding at /setup first.");
    return ctx.ws.context;
  };
  const withVoices = hasAuthorVoices(ctx);
  const validFields = contextFields(ctx).join(", ");
  return {
    get_context: {
      description:
        `Get the current active product marketing context, positioning, product category, business model, ICP, core problem, messaging pillars, key differentiators, competitive landscape, why alternatives fall short, brand voice, customer language, proof points, audiences, objections, switching dynamics, learnings and the AI visibility prompt sets. Use get_audience to read one audience by slug.${withVoices ? " authorVoices lists each author voice's slug, name and role only: use get_author_voice to read one in full." : ""}`,
      handler: () => {
        const { authorVoices: _full, ...context } = active();
        return withVoices ? { ...context, authorVoices: authorVoiceSummaries(active()) } : context;
      },
    },
    get_audience: {
      description: "Read one audience from the context by its slug: who they are, what they are measured on, what they fear, the words they use. Without a slug, lists every audience slug and name. Drafting skills take an audience and read exactly one.",
      input: z.object({ slug: z.string().trim().max(64).optional() }),
      handler: (a) => {
        const list = audienceList(active());
        if (!a["slug"]) return list.map((x) => ({ slug: x["slug"], name: x["name"] }));
        const hit = list.find((x) => String(x["slug"]).toLowerCase() === String(a["slug"]).toLowerCase());
        if (!hit) fail(`No audience '${String(a["slug"])}'. Known: ${list.length ? list.map((x) => x["slug"]).join(", ") : "none yet, propose one with propose_context_update"}.`);
        return { slug: hit["slug"], name: hit["name"] ?? "", whoTheyAre: hit["whoTheyAre"] ?? "", measuredOn: hit["measuredOn"] ?? "", fears: hit["fears"] ?? "", words: hit["words"] ?? "" };
      },
    },
    ...(withVoices ? { get_author_voice: authorVoiceTool(active) } : {}),
    get_context_history: {
      description: "List all previous versions of the product marketing context with version number, change summary, who changed it, and when.",
      input: z.object({ limit: z.number().optional().default(10) }),
      handler: (a) =>
        [...ctx.ws.contextHistory]
          .sort((x, y) => Number(y["version"]) - Number(x["version"]))
          .slice(0, Number(a["limit"] ?? 10))
          .map((v) => ({ id: v["id"], version: v["version"], changeSummary: v["changeSummary"] ?? null, updateSource: v["updateSource"] ?? null, updatedBy: v["updatedBy"] ?? null, createdAt: v["createdAt"] })),
    },
    propose_context_update: {
      description: `Propose changes to the product marketing context for a person to review in the Quiver UI before they take effect. Call get_context first. "add" appends only new items to a list field; "correct" fixes one list item (replaces + item) or one non-list field (value) and needs what_is_wrong. One proposal per field. Valid fields: ${validFields}.`,
      input: z.object({
        proposals: z
          .array(
            z.object({
              field: z.string(),
              op: z.enum(["add", "correct"]).optional(),
              items: z.array(z.unknown()).optional(),
              replaces: z.string().optional(),
              item: z.unknown().optional(),
              value: z.unknown().optional(),
              what_is_wrong: z.string().optional(),
              rationale: z.string(),
              current: z.unknown().optional(),
              proposed: z.unknown().optional(),
            }),
          )
          .min(1)
          .max(10),
        source_note: z.string().optional(),
      }),
      handler: (a) => {
        ctx.write("propose_context_update", a);
        const proposals = a["proposals"] as Row[];
        const bad = proposals.map((p) => String(p["field"])).filter((f) => !contextFields(ctx).includes(f));
        if (bad.length) fail(`Invalid context field(s): ${bad.join(", ")}. Valid fields: ${validFields}`);
        const refused = proposals.filter((p) => p["op"] === "correct" && !p["what_is_wrong"]);
        const ok = proposals.filter((p) => !refused.includes(p));
        if (ok.length === 0) fail(`No proposal was created.\n${refused.map((p) => `${String(p["field"])}: a correction needs what_is_wrong.`).join("\n")}`);
        const id = ctx.id("plog");
        ctx.ws.performanceLogs.push({
          id,
          artifactId: null,
          campaignId: resolveCampaignId(ctx, undefined, undefined, true) ?? null,
          logType: "context_proposal",
          proposedContextUpdates: ok.map((p) => ({ ...p, status: "pending" })),
          contextUpdateStatus: "pending",
          qualitativeNotes: a["source_note"] ?? "Proposed via MCP",
          recordedBy: "mcp",
          recordedAt: ctx.now().toISOString(),
        });
        const fields = ok.map((p) => `${String(p["field"])} (${String(p["op"] ?? "correct")})`).join(", ");
        const note = refused.length ? `\nNot proposed:\n${refused.map((p) => `${String(p["field"])}: a correction needs what_is_wrong.`).join("\n")}` : "";
        return `Proposal created (log ID: ${id}).\nFields proposed: ${fields}${note}\nA person reviews and approves it at /context in the Quiver UI.`;
      },
    },
    apply_context_update: {
      description: "Immediately apply one or more field updates to the product marketing context, creating a new context version. This takes effect right away with no approval step, use only when the user has explicitly told you what to change. For AI-inferred suggestions, use propose_context_update instead.",
      input: z.object({ updates: z.record(z.string(), z.unknown()), change_summary: z.string() }),
      handler: (a) => {
        ctx.write("apply_context_update", a);
        const version = Number(ctx.ws.context["version"] ?? 1) + 1;
        ctx.ws.contextHistory.push({ id: ctx.ws.context["id"], version: ctx.ws.context["version"], changeSummary: ctx.ws.context["changeSummary"], createdAt: ctx.ws.context["createdAt"] });
        ctx.ws.context = { ...ctx.ws.context, ...(a["updates"] as Row), id: ctx.id("ctx"), version, changeSummary: a["change_summary"], updateSource: "mcp", createdAt: ctx.now().toISOString() };
        return { id: ctx.ws.context["id"], version, isActive: true };
      },
    },
    restore_context_version: {
      description: "Restore a previous version of the product marketing context. Creates a new context version copying the content from the specified historical version.",
      input: z.object({ version_id: z.string() }),
      handler: (a) => {
        ctx.write("restore_context_version", a);
        if (!ctx.ws.contextHistory.some((v) => v["id"] === a["version_id"])) fail(`Context version '${String(a["version_id"])}' not found.`);
        const version = Number(ctx.ws.context["version"] ?? 1) + 1;
        return { id: ctx.id("ctx"), version, isActive: true };
      },
    },
  };
}

function researchTools(ctx: StoreCtx): Record<string, ToolSpec> {
  const entry = (id: string): Row => ctx.ws.research.find((r) => r["id"] === id) ?? fail(`Research entry '${id}' not found.`);
  const quotesOf = (r: Row): Row[] => (Array.isArray(r["quotes"]) ? (r["quotes"] as Row[]) : []);
  const validate = (field: string, value: unknown, valid: string[]) => {
    if (value !== undefined && !valid.includes(String(value))) fail(`Invalid ${field} '${String(value)}'. Valid values: ${valid.join(", ")}`);
  };
  return {
    list_research_entries: {
      description: "List customer research entries with optional filters. Returns title, source type, contact info, themes, sentiment, and quote count.",
      input: z.object({ source_type: opt(), segment: opt(), stage: opt(), theme: opt(), campaign_id: opt(), campaign_name: opt(), product_signal: z.boolean().optional(), limit: z.number().optional().default(20) }),
      handler: (a) => {
        const campaignId = resolveCampaignId(ctx, a["campaign_id"], a["campaign_name"]);
        return ctx.ws.research
          .filter(
            (r) =>
              (!a["source_type"] || r["sourceType"] === a["source_type"]) &&
              (!a["segment"] || contains(r["contactSegment"], String(a["segment"]))) &&
              (!a["stage"] || r["contactStage"] === a["stage"]) &&
              (!a["theme"] || quotesOf(r).some((q) => q["theme"] === a["theme"])) &&
              (!campaignId || r["campaignId"] === campaignId) &&
              (a["product_signal"] === undefined || r["productSignal"] === a["product_signal"]),
          )
          .sort((x, y) => iso(y["createdAt"]).localeCompare(iso(x["createdAt"])))
          .slice(0, Number(a["limit"] ?? 20))
          .map(({ quotes, ...r }) => ({ ...r, campaign: campaignRef(ctx, r["campaignId"]), _count: { quotes: Array.isArray(quotes) ? quotes.length : 0 } }));
      },
    },
    get_research_entry: {
      description: "Get full detail for a research entry including quotes, AI summary, themes, sentiment, and hypothesis signals. Look up by ID or title (case-insensitive partial match).",
      input: z.object({ id: opt(), title: opt() }),
      handler: (a) => {
        let id = a["id"] as string | undefined;
        if (!id && a["title"]) {
          const hits = ctx.ws.research.filter((r) => contains(r["title"], String(a["title"])));
          if (hits.length === 0) fail(`No research entry found matching '${String(a["title"])}'.`);
          if (hits.length > 1) return `Found ${hits.length} entries matching '${String(a["title"])}': ${hits.map((r) => `${String(r["title"])} (${String(r["id"])})`).join(", ")}. Provide the id.`;
          id = String(hits[0]!["id"]);
        }
        if (!id) fail("Either id or title is required.");
        const r = entry(id);
        return { ...r, campaign: campaignRef(ctx, r["campaignId"]), quotes: quotesOf(r) };
      },
    },
    save_research_entry: {
      description: "Save a new customer research entry. AI processing (summary, themes, sentiment, quote extraction) runs automatically in the background.",
      input: z.object({
        title: z.string(), source_type: z.string(), raw_notes: z.string(), contact_name: opt(), contact_company: opt(), contact_segment: opt(),
        contact_stage: opt(), research_date: opt(), campaign_id: opt(), campaign_name: opt(), product_signal: z.boolean().optional(), product_note: opt(),
      }),
      handler: (a) => {
        ctx.write("save_research_entry", a);
        validate("source_type", a["source_type"], SOURCE_TYPES);
        validate("contact_stage", a["contact_stage"], CONTACT_STAGES);
        const id = ctx.id("res");
        const now = ctx.now().toISOString();
        ctx.ws.research.push({
          id, title: a["title"], sourceType: a["source_type"], rawNotes: a["raw_notes"], contactName: a["contact_name"] ?? null, contactCompany: a["contact_company"] ?? null,
          contactSegment: a["contact_segment"] ?? null, contactStage: a["contact_stage"] ?? null, researchDate: a["research_date"] ?? null,
          campaignId: resolveCampaignId(ctx, a["campaign_id"], a["campaign_name"]) ?? null, productSignal: a["product_signal"] ?? false, productNote: a["product_note"] ?? null,
          summary: null, sentiment: null, sentimentLocked: false, hypothesisSignals: null, reviewedAt: null, createdBy: "mcp", createdAt: now, updatedAt: now, quotes: [],
        });
        return { entry_id: id, title: a["title"], processing: true, message: "Entry saved. AI is processing summary, themes, quotes in the background." };
      },
    },
    list_quotes: {
      description: "List extracted research quotes (Voice-of-Customer library). Includes parent entry metadata. Featured quotes appear first.",
      input: z.object({ theme: opt(), segment: opt(), featured_only: z.boolean().optional(), limit: z.number().optional().default(50) }),
      handler: (a) =>
        ctx.ws.research
          .flatMap((r) => quotesOf(r).map((q): Row & { researchEntry: Row } => ({ ...q, researchEntry: { id: r["id"], title: r["title"], sourceType: r["sourceType"], researchDate: r["researchDate"] ?? null, contactName: r["contactName"] ?? null, contactCompany: r["contactCompany"] ?? null, contactSegment: r["contactSegment"] ?? null } })))
          .filter((q) => (!a["theme"] || q["theme"] === a["theme"]) && (!a["segment"] || contains(q["segment"] ?? q.researchEntry["contactSegment"], String(a["segment"]))) && (!a["featured_only"] || q["isFeatured"] === true))
          .sort((x, y) => Number(Boolean(y["isFeatured"])) - Number(Boolean(x["isFeatured"])))
          .slice(0, Number(a["limit"] ?? 50)),
    },
    get_linear_payload: {
      description: "Generate a formatted Linear issue payload from a research entry with a product signal. Returns title, description, and entry URL. Does NOT call the Linear API.",
      input: z.object({ entry_id: opt(), entry_title: opt() }),
      handler: (a) => {
        const r = a["entry_id"] ? entry(String(a["entry_id"])) : ctx.ws.research.find((x) => x["productSignal"] && contains(x["title"], String(a["entry_title"] ?? "\u0000"))) ?? fail("Either entry_id or entry_title is required.");
        if (!r["productSignal"]) fail(`Research entry '${String(r["title"])}' does not have a product signal. Flag it first.`);
        const quotes = quotesOf(r).filter((q) => q["theme"] === "feature_gap" || q["isFeatured"]).map((q) => `> "${String(q["quote"])}"`);
        return {
          title: `[Research Signal] ${String(r["productNote"] ?? r["title"]).slice(0, 60)}`,
          description: ["## Product Signal from Research", "", `**Entry:** ${String(r["title"])}`, "", r["productNote"] ? `### Product Note\n${String(r["productNote"])}\n` : "", ...(quotes.length ? ["### Key Quotes", ...quotes] : [])].join("\n"),
          entry_url: `/research/${String(r["id"])}`,
        };
      },
    },
    update_research_entry: {
      description: "Update fields on an existing research entry. Only fields that are provided will be updated. WARNING: raw_notes REPLACES the existing notes entirely, it does not append.",
      input: z.object({ id: z.string(), title: opt(), research_date: opt(), contact_name: opt(), contact_company: opt(), contact_segment: opt(), contact_stage: opt(), sentiment: opt(), product_signal: z.boolean().optional(), product_note: opt(), source_type: opt(), raw_notes: opt() }),
      handler: (a) => {
        ctx.write("update_research_entry", a);
        const r = entry(String(a["id"]));
        validate("sentiment", a["sentiment"], ["positive", "negative", "neutral", "mixed"]);
        validate("contact_stage", a["contact_stage"], CONTACT_STAGES);
        validate("source_type", a["source_type"], SOURCE_TYPES);
        const map: Record<string, string> = { title: "title", research_date: "researchDate", contact_name: "contactName", contact_company: "contactCompany", contact_segment: "contactSegment", contact_stage: "contactStage", sentiment: "sentiment", product_signal: "productSignal", product_note: "productNote", source_type: "sourceType", raw_notes: "rawNotes" };
        for (const [k, col] of Object.entries(map)) if (a[k] !== undefined) r[col] = a[k];
        if (a["sentiment"] !== undefined) r["sentimentLocked"] = true;
        r["updatedAt"] = ctx.now().toISOString();
        return { id: r["id"], title: r["title"], sourceType: r["sourceType"], sentiment: r["sentiment"] ?? null, sentimentLocked: r["sentimentLocked"] ?? false, productSignal: r["productSignal"] ?? false, contactName: r["contactName"] ?? null, contactCompany: r["contactCompany"] ?? null, updatedAt: r["updatedAt"] };
      },
    },
    delete_research_entry: {
      description: "Permanently delete a research entry and all its associated quotes. This action cannot be undone.",
      input: z.object({ id: z.string() }),
      handler: (a) => {
        ctx.write("delete_research_entry", a);
        const r = entry(String(a["id"]));
        ctx.ws.research = ctx.ws.research.filter((x) => x !== r);
        const n = quotesOf(r).length;
        return `Deleted research entry '${String(r["title"])}' and ${n} associated quote${n === 1 ? "" : "s"}.`;
      },
    },
    update_quote: {
      description: "Update a research quote's theme. Featuring is deliberately not available here: a person decides which quotes are featured.",
      input: z.object({ quote_id: z.string(), theme: opt() }),
      handler: (a) => {
        ctx.write("update_quote", a);
        const q = ctx.ws.research.flatMap(quotesOf).find((x) => x["id"] === a["quote_id"]) ?? fail(`Research quote '${String(a["quote_id"])}' not found.`);
        validate("theme", a["theme"], THEMES);
        if (a["theme"] !== undefined) q["theme"] = a["theme"];
        return q;
      },
    },
    delete_quote: {
      description: "Permanently delete a research quote.",
      input: z.object({ quote_id: z.string() }),
      handler: (a) => {
        ctx.write("delete_quote", a);
        const r = ctx.ws.research.find((x) => quotesOf(x).some((q) => q["id"] === a["quote_id"])) ?? fail(`Research quote '${String(a["quote_id"])}' not found.`);
        r["quotes"] = quotesOf(r).filter((q) => q["id"] !== a["quote_id"]);
        return `Deleted quote ${String(a["quote_id"])}.`;
      },
    },
  };
}

function competitorTools(ctx: StoreCtx): Record<string, ToolSpec> {
  const find = (id: string): Row => ctx.ws.competitors.find((c) => c["id"] === id) ?? fail("Competitor not found");
  const pages = z.array(z.object({ surface: z.enum(SURFACES), url: z.string() })).optional();
  const intel = (): Row => ({ cadence: "weekly", optedInAt: "2026-08-04T10:00:00.000Z", optedInBy: "user_tessa", ...(ctx.ws.settings.competitiveIntel ?? {}) });
  return {
    list_competitors: {
      description: "List the competitors this workspace watches, with each one's last scan, what changed on it, the standing watch list and the id of the brief artifact produced. Reading costs nothing.",
      handler: () => ({
        competitors: ctx.ws.competitors.map((c) => ({
          id: c["id"], name: c["name"], homepageUrl: c["homepageUrl"] ?? null, isActive: c["isActive"] ?? true,
          watchedPages: Array.isArray(c["watchedPages"]) ? (c["watchedPages"] as unknown[]).length : 0, lastScanAt: c["lastScanAt"] ?? null,
          watchList: Array.isArray(c["watchList"]) ? (c["watchList"] as Row[]).map((w) => (typeof w === "string" ? w : w["text"])) : [], latest: c["latest"] ?? null,
        })),
        limits: { competitors: 10, pagesPerCompetitor: 8 },
      }),
    },
    get_competitor: {
      description: "Get the full profile of one watched competitor from its latest scan: the per-surface extraction, the field-level change log with before and after values, the watch list and the score history.",
      input: z.object({ competitor_id: z.string() }),
      handler: (a) => find(String(a["competitor_id"])),
    },
    add_competitor: {
      description: "Start watching a competitor. Supply the homepage and, optionally, the specific pages to watch as {surface, url} pairs; with none supplied the obvious surfaces are discovered from the homepage navigation.",
      input: z.object({ name: z.string(), homepage_url: z.string(), pages }),
      handler: (a) => {
        ctx.write("add_competitor", a);
        if (!/^https:\/\//.test(String(a["homepage_url"]))) fail("homepage_url must be a public https URL.");
        const watched = (a["pages"] as Row[] | undefined) ?? [{ surface: "homepage", url: a["homepage_url"] }, { surface: "pricing", url: `${String(a["homepage_url"]).replace(/\/$/, "")}/pricing` }];
        const row: Row = { id: ctx.id("cmp"), name: a["name"], homepageUrl: a["homepage_url"], isActive: true, watchedPages: watched, lastScanAt: null, watchList: [], latest: null };
        ctx.ws.competitors.push(row);
        return `Now watching ${String(a["name"])} (id: ${String(row["id"])}) across ${watched.length} surfaces: ${watched.map((p) => p["surface"]).join(", ")}.\nA baseline scan is running now and will appear on the competitor shortly; the comparison brief arrives from the next scheduled scan.`;
      },
    },
    run_competitor_scan: {
      description: "Run the scheduled competitor scan now. Scans only competitors the workspace's cadence (weekly or monthly) says are already due, it runs the schedule early, it does not override it.",
      input: z.object({ competitor_id: opt() }),
      handler: () => (ctx.ws.competitors.length === 0 ? "No competitors are being watched yet. Add one with add_competitor." : "Nothing is due yet: every competitor was scanned within the weekly cadence. The next scan is due Monday."),
    },
    update_competitor: {
      description: "Edit a competitor this workspace already watches: rename it, correct its homepage URL, pause or resume it, or replace the list of watched pages. Costs nothing.",
      input: z.object({ competitor_id: z.string(), name: opt(), homepage_url: opt(), is_active: z.boolean().optional(), pages }),
      handler: (a) => {
        ctx.write("update_competitor", a);
        const c = find(String(a["competitor_id"]));
        if (a["name"] === undefined && a["homepage_url"] === undefined && a["is_active"] === undefined && a["pages"] === undefined) fail("Nothing to change. Supply a name, a homepage_url, is_active or pages.");
        if (a["name"] !== undefined) c["name"] = a["name"];
        if (a["homepage_url"] !== undefined) c["homepageUrl"] = a["homepage_url"];
        if (a["is_active"] !== undefined) c["isActive"] = a["is_active"];
        if (a["pages"] !== undefined) c["watchedPages"] = a["pages"];
        const watched = (c["watchedPages"] as Row[] | undefined) ?? [];
        return `Updated ${String(c["name"])} (id: ${String(c["id"])}). Watching ${watched.length} page(s): ${watched.map((p) => p["surface"]).join(", ")}.`;
      },
    },
    remove_competitor: {
      description: "Stop watching a competitor. Its snapshots and briefs-in-progress go with it.",
      input: z.object({ competitor_id: z.string() }),
      handler: (a) => {
        ctx.write("remove_competitor", a);
        const c = find(String(a["competitor_id"]));
        ctx.ws.competitors = ctx.ws.competitors.filter((x) => x !== c);
        return `No longer watching ${String(c["name"])}. Adding another competitor still spends one of the workspace's daily adds.`;
      },
    },
    get_competitive_intel: {
      description: "Read this workspace's competitor-scanning schedule: the cadence (off, monthly or weekly), when it was first switched on and by whom. Reading costs nothing.",
      handler: () => {
        const s = intel();
        return { ...s, label: String(s["cadence"]).replace(/^./, (c) => c.toUpperCase()), agentMayEnable: false, note: s["cadence"] === "off" ? "Only an admin can turn competitor scanning on, in Settings → Competitors." : "An agent may move between monthly and weekly, or turn scanning off." };
      },
    },
    set_competitive_intel: {
      description: "Change how often this workspace re-scans its competitors: monthly, weekly, or off. An agent may move between monthly and weekly and may turn scanning OFF, but CANNOT turn it on when it is off.",
      input: z.object({ cadence: z.enum(["off", "monthly", "weekly"]) }),
      handler: (a) => {
        ctx.write("set_competitive_intel", a);
        const before = intel();
        if (before["cadence"] === "off" && a["cadence"] !== "off") fail("Competitor scanning is off. Only an admin can turn it on, in Settings → Competitors.");
        ctx.ws.settings = { ...ctx.ws.settings, competitiveIntel: { ...before, cadence: a["cadence"] } };
        return a["cadence"] === "off" ? "Competitor scanning is now off." : `Competitor scanning is now ${String(a["cadence"])}.`;
      },
    },
  };
}

function sessionAndIntegrationTools(ctx: StoreCtx): Record<string, ToolSpec> {
  return {
    list_sessions: {
      description: "List recent Quiver AI sessions with mode, title, and linked campaign.",
      input: z.object({ mode: z.enum(["strategy", "create", "feedback", "analyze", "optimize"]).optional(), campaign_id: opt(), limit: z.number().optional().default(10) }),
      handler: (a) =>
        ctx.ws.sessions
          .filter((s) => (!a["mode"] || s["mode"] === a["mode"]) && (!a["campaign_id"] || s["campaignId"] === a["campaign_id"]))
          .slice(0, Number(a["limit"] ?? 10))
          .map((s) => ({ id: s["id"], title: s["title"], mode: s["mode"], campaign: campaignRef(ctx, s["campaignId"])?.["name"], createdAt: s["createdAt"], updatedAt: s["updatedAt"] })),
    },
    get_session: {
      description: "Get the full message history and metadata for a specific Quiver session.",
      input: z.object({ session_id: z.string() }),
      handler: (a) => ctx.ws.sessions.find((s) => s["id"] === a["session_id"]) ?? fail(`No session found with ID '${String(a["session_id"])}'.`),
    },
    delete_session: {
      description: "Permanently delete a session. Attached artifacts survive with their sessionId cleared.",
      input: z.object({ session_id: z.string() }),
      handler: (a) => {
        ctx.write("delete_session", a);
        const s = ctx.ws.sessions.find((x) => x["id"] === a["session_id"]) ?? fail(`Session '${String(a["session_id"])}' not found.`);
        ctx.ws.sessions = ctx.ws.sessions.filter((x) => x !== s);
        return `Deleted session '${String(s["title"] ?? s["id"])}'.`;
      },
    },
    get_integrations: {
      description: "Read the workspace integrations config: for each category (crm, analytics, email, tracker, …) the tool the workspace uses and the field mapping from the names skills use to the names in that tool. An adapter reads this before calling a tool.",
      input: z.object({ category: z.string().trim().min(1).max(40).optional() }),
      handler: (a) => {
        if (!a["category"]) return ctx.ws.integrations;
        const entry = ctx.ws.integrations[String(a["category"])] as Row | undefined;
        return entry ? { category: a["category"], configured: true, ...entry } : { category: a["category"], configured: false };
      },
    },
    set_integrations: {
      description: "Set (or remove) one category of the workspace integrations config: the tool used for it and its field mapping. Members only. Never put credentials here.",
      input: z.object({ category: z.string().trim().min(1).max(40), tool: z.string().trim().min(1).max(40).optional(), fields: z.record(z.string(), z.string()).optional(), remove: z.boolean().optional() }),
      handler: (a) => {
        ctx.write("set_integrations", a);
        const next = { ...ctx.ws.integrations };
        if (a["remove"]) delete next[String(a["category"])];
        else if (!a["tool"]) fail("Provide tool, or remove: true.");
        else next[String(a["category"])] = { tool: a["tool"], fields: a["fields"] ?? {} };
        ctx.ws.integrations = next;
        return next;
      },
    },
  };
}

export function libraryTools(ctx: StoreCtx): Record<string, ToolSpec> {
  return { ...contextTools(ctx), ...researchTools(ctx), ...artifactTools(ctx), ...competitorTools(ctx), ...sessionAndIntegrationTools(ctx) };
}

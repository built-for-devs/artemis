// Dev tool: the adapter categories that only an overlay's `_adapters` connects, as data: each
// operation of the category's "Interface" table (adapters/*/SKILL.md), its inputs, and what it answers
// when the overlay's `adapterAnswers` has no entry for the call: the empty shape for a list, "not
// found" for one item, a success in the documented shape for a write. WRITE_TOOLS holds the write
// operations of `crm` and `tracker`, whose reads are in fake-crm.ts and fake-tracker.ts.
import { createHash } from "node:crypto";
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { cannedAnswer, checkArgs, type InputSchema } from "./adapter-answers.ts";
import { scoreAnswer } from "./fake-ai-visibility.ts";
import { DEV_TRACE_TOOLS } from "./fake-dev-trace.ts";
import { actOnPage, openPage, readPage, screenshotPage } from "./fake-browser.ts";
import { readRepo } from "./fake-repo.ts";
import { recordCrm, recordIssue, recordTags, withTags, withWrites, writtenTags } from "./fake-writes.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

export const ADAPTER_KINDS = ["browser", "repo", "email", "publish", "social", "support", "listening", "enrichment", "images", "meetings", "community", "ai-visibility"] as const;
export type AdapterKind = (typeof ADAPTER_KINDS)[number];

export interface AdapterTool {
  name: string;
  description: string;
  inputSchema: InputSchema;
  /** Answers from the workspace itself, before `adapterAnswers`; null when it has nothing. */
  own?: (args: Row, ws: Workspace) => Row | null;
  /** The answer when no `adapterAnswers` entry matches. An `error` key makes it an error result. */
  fallback: (args: Row, ws: Workspace) => Row;
  /** Keeps what a write did, so this run's later reads show it. */
  record?: (args: Row, result: Row, ws: Workspace) => void;
  /** Finishes an answer: puts this run's writes into a read, or notes what the call asked for and did not get. */
  refresh?: (ws: Workspace, answer: Row, args: Row) => Row;
}

const str = { type: "string", minLength: 1 };
const num = { type: "number" };
const bool = { type: "boolean" };
const obj = { type: "object" };
const strs = { type: "array", items: { type: "string" } };
const since = { ...str, description: "ISO 8601 timestamp" };
const oneOf = (...values: string[]): Row => ({ type: "string", enum: values });

const notFound = (id: unknown): Row => ({ error: `not found: ${String(id)}` });
/** An id for what a write made: the same call gets the same id. */
const idOf = (prefix: string, args: Row): string => `${prefix}_${createHash("sha1").update(JSON.stringify(args)).digest("hex").slice(0, 10)}`;
const numberOf = (args: Row): number => 100 + (Number.parseInt(idOf("", args).slice(1, 7), 16) % 900);

function tool(name: string, about: string, properties: Record<string, unknown>, required: string[], fallback: AdapterTool["fallback"], own?: AdapterTool["own"]): AdapterTool {
  return { name, description: about, inputSchema: { type: "object", properties, ...(required.length ? { required } : {}) }, fallback, ...(own ? { own } : {}) };
}

const BROWSER: AdapterTool[] = [
  tool("open", "browser adapter open: opens a page in a new session. Returns { session_id, url, title, status }.", { url: str }, ["url"], openPage),
  tool("read", "browser adapter read: the session's current page. Returns { url, title, content }.", { session_id: str, format: { ...oneOf("text", "markdown", "html"), description: "default markdown" } }, ["session_id"], readPage),
  tool("screenshot", "browser adapter screenshot: an image of the session's current page. Returns { file_path, width, height }. In this test workspace no image is written at file_path.", { session_id: str, full_page: { ...bool, description: "default false" } }, ["session_id"], screenshotPage),
  tool("act", "browser adapter act: one action on the session's current page. Returns { ok, url, title }, the page after the action.", { session_id: str, action: oneOf("click", "type", "select", "scroll", "wait"), target: { type: "string", description: "selector or visible text" }, value: { type: "string" } }, ["session_id", "action"], actOnPage),
];

const REPO: AdapterTool[] = [
  tool("read", "repo adapter read: a file or folder. Returns { path, ref, type, sha, content, entries }; type is file or dir, content is set for a file and entries ([{ name, path, type }]) for a dir.", { repo: str, path: { type: "string", description: "path in the repo; empty for the root" }, ref: str }, ["repo", "path"], (a) => notFound(a["path"] || "/"), readRepo),
  tool("diff", "repo adapter diff: what changed between two refs. Returns { url, files: [ { path, status, additions, deletions, patch } ] }.", { repo: str, base: str, head: str }, ["repo", "base", "head"], (a) => notFound(`${String(a["base"])}...${String(a["head"])}`)),
  tool("pr", "repo adapter pr: one pull request, read only. Returns { number, title, state, merged, author, base, head, body, url, files: [ { path, status, additions, deletions } ] }.", { repo: str, number: num }, ["repo", "number"], (a) => notFound(a["number"])),
];

const bodies = { subject: str, body_html: str, body_text: str };

function transactional(args: Row): Row {
  if (!args["template_id"] && !(args["subject"] && args["body_html"] && args["body_text"])) bad("transactional needs template_id, or subject, body_html and body_text.");
  return { message_id: idOf("msg", args), status: "accepted" };
}

const EMAIL: AdapterTool[] = [
  tool("create_sequence", `email adapter create_sequence: creates a sequence for an audience. Returns { sequence_id, status, url }; status is draft or active.`, { name: str, steps: { type: "array", items: { type: "object", properties: { ...bodies, delay_days: num } } }, audience_id: str }, ["name", "steps", "audience_id"], (a) => ({ sequence_id: idOf("seq", a), status: "draft", url: `https://email.example/sequences/${idOf("seq", a)}` })),
  tool("send_to_list", `email adapter send_to_list: sends one email to an audience, at schedule_at when given. Returns { send_id, status, url }.`, { audience_id: str, from: str, ...bodies, schedule_at: since }, ["audience_id", "from", "subject", "body_html", "body_text"], (a) => ({ send_id: idOf("send", a), status: a["schedule_at"] ? "scheduled" : "sent", url: `https://email.example/sends/${idOf("send", a)}` })),
  tool("transactional", `email adapter transactional: sends one email to one person, from template_id or from subject, body_html and body_text. Returns { message_id, status }.`, { to: str, template_id: str, ...bodies, data: obj, idempotency_key: str }, ["to", "idempotency_key"], transactional),
];

function cmsEntry(args: Row): Row {
  const fields = args["fields"] as Row;
  for (const key of ["title", "slug", "body"]) if (!fields[key]) bad(`fields.${key} is required.`);
  return { entry_id: idOf("entry", args), url: `https://cms.example/${String(args["collection"])}/${String(fields["slug"])}`, status: args["status"] };
}

const PUBLISH: AdapterTool[] = [
  tool("open_pr_to_repo_path", `publish adapter open_pr_to_repo_path: commits one file to a branch and opens a pull request. Returns { pr_number, url, branch }.`, { repo: str, base_branch: str, branch: str, path: str, content: str, title: str, body: { type: "string" }, draft: bool }, ["repo", "base_branch", "branch", "path", "content", "title", "body"], (a) => ({ pr_number: numberOf(a), url: `https://github.com/${String(a["repo"])}/pull/${numberOf(a)}`, branch: a["branch"] })),
  tool("create_cms_entry", `publish adapter create_cms_entry: creates an entry in a CMS collection. Returns { entry_id, url, status }.`, { collection: str, fields: { ...obj, description: "at least title, slug and body" }, status: oneOf("draft", "published") }, ["collection", "fields", "status"], cmsEntry),
];

const SOCIAL: AdapterTool[] = [
  tool("schedule", `social adapter schedule: schedules a post on an account. Returns { post_id, status, scheduled_at, url }.`, { account_id: str, text: str, media_urls: strs, scheduled_at: since }, ["account_id", "text", "scheduled_at"], (a) => ({ post_id: idOf("post", a), status: "scheduled", scheduled_at: a["scheduled_at"], url: `https://social.example/posts/${idOf("post", a)}` })),
  tool("post", `social adapter post: publishes a post on an account now. Returns { post_id, status, url }.`, { account_id: str, text: str, media_urls: strs, reply_to: { ...str, description: "post id" } }, ["account_id", "text"], (a) => ({ post_id: idOf("post", a), status: "sent", url: `https://social.example/posts/${idOf("post", a)}` })),
];

/** The tags a ticket has: the ones this run set, else the ones `adapterAnswers` gives it. */
function tagsOf(args: Row, ws: Workspace): string[] {
  const lists = (ws.adapterAnswers?.["support"]?.["list_tickets"] ?? []) as Row[];
  const listed = lists.flatMap((e) => ((e["returns"] as Row)["tickets"] ?? []) as Row[]).find((t) => t["id"] === args["ticket_id"]);
  return (writtenTags(ws, String(args["ticket_id"])) ?? cannedAnswer(ws, "support", "read_ticket", { ticket_id: args["ticket_id"] })?.["tags"] ?? listed?.["tags"] ?? []) as string[];
}

function tagTicket(args: Row, ws: Workspace): Row {
  const have = tagsOf(args, ws);
  const remove = new Set((args["remove"] ?? []) as string[]);
  return { ticket_id: args["ticket_id"], tags: [...new Set([...have, ...(args["add"] as string[])])].filter((t) => !remove.has(t)) };
}

const SUPPORT: AdapterTool[] = [
  { ...tool("list_tickets", "support adapter list_tickets: tickets updated since a time. Returns { tickets: [ { id, subject, status, requester_id, tags, created_at, updated_at, url } ], next_cursor }.", { status: oneOf("open", "pending", "solved", "any"), since, limit: num, cursor: str }, ["status", "since"], () => ({ tickets: [], next_cursor: null })), refresh: withTags },
  { ...tool("read_ticket", "support adapter read_ticket: one ticket with its messages. Returns { id, subject, status, requester: { id, name, email }, tags, url, messages: [ { id, author_role, body, created_at } ] }; author_role is customer, agent or bot.", { ticket_id: str }, ["ticket_id"], (a) => notFound(a["ticket_id"])), refresh: withTags },
  { ...tool("tag", `support adapter tag: adds and removes tags on a ticket. Returns { ticket_id, tags }.`, { ticket_id: str, add: strs, remove: strs }, ["ticket_id", "add"], tagTicket), record: (a, r, ws) => recordTags(ws, String(a["ticket_id"]), r["tags"]) },
];

const noItems = (): Row => ({ items: [] });
const ITEM = "id, source, url, author, text, posted_at";

const LISTENING: AdapterTool[] = [
  tool("get_mentions", `listening adapter get_mentions: posts that name a term. Returns { items: [ { ${ITEM}, matched_term, sentiment } ] }; sentiment is positive, neutral, negative or null.`, { terms: strs, since, limit: num }, ["terms", "since"], noItems),
  tool("get_pain_signals", `listening adapter get_pain_signals: posts that describe a problem. Returns { items: [ { ${ITEM}, matched_topic } ] }.`, { topics: strs, since, limit: num }, ["topics", "since"], noItems),
  tool("get_competitor_signals", `listening adapter get_competitor_signals: posts about competitors. Returns { items: [ { ${ITEM}, competitor, signal } ] }; signal is mention, complaint, switching, launch or hiring.`, { competitors: strs, since, limit: num }, ["competitors", "since"], noItems),
];

function profile(args: Row): Row {
  const key = args["email"] ?? args["domain"];
  return key ? notFound(key) : bad("email_or_domain_to_profile needs an email or a domain.");
}

const ENRICHMENT: AdapterTool[] = [
  tool("email_or_domain_to_profile", "enrichment adapter email_or_domain_to_profile: who is behind an email or a domain (one of the two). Returns { kind, name, title, company, domain, location, links, source, confidence }; kind is person or company, confidence is high, medium or low.", { email: str, domain: str }, [], profile),
];

/** Without a template, the catalog in the images mapping; with one, the image it would have drawn, in the template's named size or a "1200x630" one. */
function render(args: Row, ws: Workspace): Row {
  const fields = (ws.integrations["images"] as Row | undefined)?.["fields"] as Row | undefined;
  const templates = (Array.isArray(fields?.["templates"]) ? fields["templates"] : []) as Row[];
  if (!args["template"]) return { templates: templates.map((t) => ({ name: t["name"], sizes: t["sizes"], fields: ((t["fields"] ?? []) as Row[]).map((f) => ({ name: f["name"], type: f["type"], max_chars: f["max_chars"] })) })) };
  const sizes = (templates.find((t) => t["name"] === args["template"])?.["sizes"] ?? []) as Row[];
  const named = sizes.find((z) => z["name"] === args["size"]) ?? (args["size"] ? undefined : sizes[0]);
  const [, textW, textH] = /(\d{2,5})\s*x\s*(\d{2,5})/i.exec(String(args["size"] ?? "")) ?? [];
  const [w, h] = [named?.["width"] ?? textW, named?.["height"] ?? textH];
  return { file_path: args["output_path"] ?? `/tmp/renders/${String(args["template"])}.png`, width: Number(w ?? 1200), height: Number(h ?? 630), bytes: 84_000 + numberOf(args) };
}

const IMAGES: AdapterTool[] = [
  tool("render_from_template", "images adapter render_from_template: draws an image from a template to output_path. Returns { file_path, width, height, bytes }; without a template, the catalog { templates: [ { name, sizes: [ { name, width, height } ], fields: [ { name, type, max_chars } ] } ] }. In this test workspace no image is written at file_path.", { template: str, size: str, fields: obj, output_path: str }, [], render),
];

const MEETINGS: AdapterTool[] = [
  tool("list", "meetings adapter list: meetings since a time. Returns { meetings: [ { id, title, started_at, duration_minutes, participants: [ { name, email } ], url } ], next_cursor }.", { since, until: since, limit: num, cursor: str }, ["since"], () => ({ meetings: [], next_cursor: null })),
  tool("transcript", "meetings adapter transcript: what was said in one meeting. Returns { meeting_id, segments: [ { speaker, start_seconds, text } ] }.", { meeting_id: str }, ["meeting_id"], (a) => notFound(a["meeting_id"])),
  tool("notes", "meetings adapter notes: one meeting's notes. Returns { meeting_id, summary, action_items: [ { text, owner } ], url }.", { meeting_id: str }, ["meeting_id"], (a) => notFound(a["meeting_id"])),
];

const COMMUNITY: AdapterTool[] = [
  tool("read_channels", "community adapter read_channels: messages by channel. Returns { channels: [ { id, name, messages: [ { id, thread_id, author_id, author_name, text, url, created_at, reply_count } ] } ] }.", { channels: { ...strs, description: "channel ids; default from the mapping" }, since, limit: num }, ["since"], () => ({ channels: [] })),
  tool("unanswered_threads", "community adapter unanswered_threads: threads with no reply. Returns { threads: [ { id, channel_id, title, author_id, author_name, url, created_at, last_activity_at } ] }.", { channels: strs, since, min_age_hours: { ...num, description: "default 24" } }, ["since"], () => ({ threads: [] })),
  tool("members_active", "community adapter members_active: the members who posted. Returns { members: [ { id, handle, message_count, last_active_at } ] }.", { channels: strs, since, limit: num }, ["since"], () => ({ members: [] })),
];

/** A run that reached no engine: nothing asked, nothing scored. */
function emptyRun(args: Row): Row {
  const skipped = ((args["engines"] ?? []) as string[]).map((engine) => ({ engine, reason: "not reachable" }));
  return { run_id: null, path: null, engines_run: [], engines_skipped: skipped, prompts_run: 0, prompts_answered: 0, score: null, rollups: {} };
}

const AI_VISIBILITY: AdapterTool[] = [
  tool("run_prompt_set", "ai-visibility adapter run_prompt_set: asks the engines a prompt set and scores the answers. Returns { run_id, path, engines_run, engines_skipped: [ { engine, reason } ], prompts_run, prompts_answered, score, rollups }.", { set: { ...str, description: "name of a set in context aiVisibility.sets" }, engines: strs, prompts: strs }, ["set"], emptyRun),
  tool("score_answer", "ai-visibility adapter score_answer: scores one engine's answer. Returns { mentioned, cited, position, framing, framing_evidence, competitors_named, sources }; position is first, in_list, last or absent, and no_answer for an empty answer_text. In this test workspace framing is only neutral or none unless the workspace holds a scored answer.", { prompt: str, engine: str, answer_text: { type: "string" }, citations: strs, brand_terms: strs, competitor_terms: strs, workspace_domains: strs, run_id: str }, ["prompt", "engine", "answer_text", "citations", "brand_terms", "competitor_terms", "workspace_domains"], scoreAnswer),
  tool("read_history", "ai-visibility adapter read_history: a set's recent runs, newest first. Returns { runs: [ { run_id, started_at, engines, score, named_in, share_of_voice, gaps } ] }.", { set: str, runs: { ...num, description: "default 5" } }, ["set"], () => ({ runs: [] })),
];

export const ADAPTER_TOOLS: Record<AdapterKind, AdapterTool[]> = {
  browser: BROWSER, repo: REPO, email: EMAIL, publish: PUBLISH, social: SOCIAL, support: SUPPORT, listening: LISTENING,
  enrichment: ENRICHMENT, images: IMAGES, meetings: MEETINGS, community: COMMUNITY, "ai-visibility": AI_VISIBILITY,
};

type CrmKind = "contact" | "company";
const same = (a: unknown, b: unknown): boolean => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/** The record an upsert's match key finds, in the CRM or in what `adapterAnswers` has `find` return. */
function matchOf(ws: Workspace, kind: CrmKind, key: string, value: unknown): Row | undefined {
  const canned = (cannedAnswer(ws, "crm", "find", { kind, [key]: value })?.["matches"] ?? []) as Row[];
  return [...(ws.crmRecords ?? []), ...canned].find((r) => r["kind"] === kind && same(r[key], value));
}

/** The record after an upsert: only the fields the call sent change. */
function recordUpsert(kind: CrmKind, key: string): AdapterTool["record"] {
  return (args, result, ws) => {
    const have = matchOf(withWrites(ws), kind, key, args[key]) ?? {};
    const sent = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined && v !== null));
    const { email, domain, name, stage, ...others } = sent;
    const own = Object.fromEntries(Object.entries({ email, domain: domain ?? others["company_domain"], name, stage }).filter(([, v]) => v !== undefined));
    recordCrm(ws, { ...have, ...own, id: result["id"], kind, attributes: { ...(have["attributes"] as Row | undefined), ...others } });
  };
}

function upsertTool(kind: CrmKind, key: "email" | "domain", properties: Record<string, unknown>): AdapterTool {
  const fallback: AdapterTool["fallback"] = (args, ws) => {
    const have = matchOf(ws, kind, key, args[key]);
    const id = have ? String(have["id"]) : idOf(kind, { [key]: String(args[key]).trim().toLowerCase() });
    return { id, created: !have, url: `https://crm.example/records/${id}` };
  };
  return { ...tool(`upsert_${kind}`, `crm adapter upsert_${kind}: creates or updates the ${kind} with this ${key}. Returns { id, created, url }.`, properties, [key], fallback), record: recordUpsert(kind, key) };
}

/** The new issue's key follows the keys the tracker's issues use: platform#412 is followed by platform#413. */
function createIssue(args: Row, ws: Workspace): Row {
  const keys = (ws.trackerIssues ?? []).flatMap((i) => [/^(.*?)(\d+)$/.exec(String(i["key"] ?? ""))].filter((m) => m !== null));
  const next = keys.length ? Math.max(...keys.map((m) => Number(m[2]))) + 1 : numberOf(args);
  const key = `${keys[0]?.[1] ?? "platform#"}${next}`;
  return { id: idOf("issue", { ...args, key }), key, url: `https://tracker.example/issues/${key}` };
}

const recordCreated: AdapterTool["record"] = (args, result, ws) =>
  recordIssue(ws, { id: result["id"], key: result["key"], title: args["title"], body: args["body"], state: "open", assignee: args["assignee"] ?? null, updated_at: new Date().toISOString() });

/** Write operations of the kinds whose reads have their own file. Served only when `_adapters` connects the kind. */
export const WRITE_TOOLS: Partial<Record<string, AdapterTool[]>> = {
  crm: [
    upsertTool("contact", "email", { email: str, name: str, role: str, company_domain: str, stage: str, source: str, notes: str }),
    upsertTool("company", "domain", { domain: str, name: str, stage: str, source: str, notes: str }),
  ],
  tracker: [
    { ...tool("create_issue", "tracker adapter create_issue: creates an issue. Returns { id, key, url }.", { title: str, body: { type: "string", description: "markdown" }, labels: strs, priority: oneOf("urgent", "high", "medium", "low"), assignee: str, project: str }, ["title", "body"], createIssue), record: recordCreated },
  ],
};

/** Adapters whose operations take or return more than their category's interface, by kind and the tool `_adapterTools` names. */
const TOOL_VARIANTS: Partial<Record<string, Record<string, AdapterTool[]>>> = { enrichment: { "dev-trace": DEV_TRACE_TOOLS } };

/** The tools defined here for a kind: all of a new kind's, and an older kind's writes when `_adapters` connected it. */
export function adapterTools(kind: string, viaAdapters: boolean, tool?: string): AdapterTool[] {
  const variant = tool === undefined ? undefined : TOOL_VARIANTS[kind]?.[tool];
  return variant ?? ADAPTER_TOOLS[kind as AdapterKind] ?? (viaAdapters ? (WRITE_TOOLS[kind] ?? []) : []);
}

/** Answers one call: the workspace's own data, then the overlay's matching `adapterAnswers` entry, then the fallback. */
export function answerAdapter(kind: string, def: AdapterTool, args: Row, ws: Workspace): Row {
  checkArgs(def.inputSchema, args);
  const answer = def.own?.(args, ws) ?? cannedAnswer(ws, kind, def.name, args) ?? def.fallback(args, withWrites(ws));
  if ("error" in answer) return answer;
  def.record?.(args, answer, ws);
  return def.refresh?.(ws, answer, args) ?? answer;
}

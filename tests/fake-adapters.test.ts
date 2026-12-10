// The fake adapter servers an eval overlay connects with `_adapters`, and what they answer.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { matchesWhen } from "../scripts/claude-code-eval/adapter-answers.ts";
import { buildEvalWorkspace, loadOverlay, sourceStates } from "../scripts/claude-code-eval/eval-workspace.ts";
import { ADAPTER_KINDS } from "../scripts/claude-code-eval/fake-adapters.ts";
import { answerSource, SOURCE_KINDS, sourceOperations, type SourceKind } from "../scripts/claude-code-eval/fake-sources.ts";
import { sourceTools } from "../scripts/claude-code-eval/fake-source-tools.ts";
import { defaultOptions, prepare, runSystemPrompt } from "../scripts/claude-code-eval/run.ts";
import { emptyWorkspace, loadFixtureWorkspace, loadShippedRubrics, type Workspace } from "../src/eval/fake-quiver-workspace.ts";
import { loadEvalCases } from "../src/eval/index.ts";
import { packageRoot } from "../src/paths.ts";

type Row = Record<string, any>;
const root = packageRoot();
const evalCase = { id: 1, prompt: "Run it.", expected_output: "", assertions: [], files: [] };
const body = (a: { body: unknown }): Row => a.body as Row;

/** The overlay as the harness loads it, from a plugin folder that holds only this one. */
function overlayOf(raw: Row) {
  const plugin = mkdtempSync(join(tmpdir(), "artemis-overlay-"));
  const dir = join(plugin, "skills", "demo", "evals", "fixtures");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "1.json"), JSON.stringify(raw));
  return loadOverlay(plugin, "demo", 1)!;
}

function workspaceOf(raw: Row, base: Workspace = emptyWorkspace()): Workspace {
  const overlay = overlayOf(raw);
  return buildEvalWorkspace({ base, shippedRubrics: [], synth: null, overlay, treg: false, sources: sourceStates([], evalCase, overlay) });
}

describe("_adapters", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("connects any source kind and maps each one the workspace has no mapping for", () => {
    const overlay = overlayOf({ _adapters: [...SOURCE_KINDS] });
    expect(Object.keys(sourceStates([], evalCase, overlay))).toEqual([...SOURCE_KINDS]);
    const ws = workspaceOf({ _adapters: [...SOURCE_KINDS] });
    const tools = Object.fromEntries(Object.entries(ws.integrations).map(([k, v]) => [k, (v as Row)["tool"]]));
    expect(tools).toMatchObject({ browser: "playwright", repo: "github", email: "loops", publish: "github", social: "buffer", support: "plain", listening: "common-room", enrichment: "github", images: "builtin", meetings: "granola", community: "discord", "ai-visibility": "artemis", crm: "attio" });
    const mapped = { tool: "typefully", fields: { x: "@demo" } };
    expect(workspaceOf({ _adapters: ["social"], integrations: { social: mapped } }).integrations).toEqual({ social: mapped });
    expect(workspaceOf({ _adapters: ["social"], integrations: { social: null } }).integrations).toEqual({});
  });

  it("wins over the older boolean key, which still works beside it", () => {
    expect(overlayOf({ _crm: false, _tracker: true, _adapters: ["crm"] }).sources).toEqual({ crm: true, tracker: true });
  });

  it("refuses an unknown kind, or answers that could never be given, naming the overlay file", () => {
    expect(() => overlayOf({ _adapters: ["browsers"] })).toThrow(/fixtures\/1\.json: _adapters names an unknown source kind "browsers"/);
    expect(() => overlayOf({ _adapters: "browser" })).toThrow(/must be a list/);
    for (const answers of [{ mail: {} }, { support: { list: [] } }, { support: { tag: [{ when: {} }] } }, { browser: { pages: [{}] } }, { browser: { open: [] } }, { support: [] }, []]) {
      expect(() => overlayOf({ adapterAnswers: answers }), JSON.stringify(answers)).toThrow(/fixtures\/1\.json: adapterAnswers/);
    }
  });

  it("changes no workspace of an eval that does not use it", async () => {
    // A synthesised company is stamped with the current time; both builds must get the same one.
    vi.useFakeTimers({ toFake: ["Date"] });
    const opts = defaultOptions({ pluginDir: root, fixtureDir: join(root, "fixtures", "workspace"), synth: "cache" });
    const base = loadFixtureWorkspace(opts.fixtureDir);
    const shipped = loadShippedRubrics(root);
    const newKinds = new Set<string>(ADAPTER_KINDS);
    const skills = readdirSync(join(root, "skills")).filter((s) => !s.startsWith("_") && existsSync(join(root, "skills", s, "evals", "evals.json")));
    let checked = 0;
    for (const skill of skills) {
      for (const c of loadEvalCases(join(root, "skills", skill))) {
        const overlay = loadOverlay(root, skill, c.id);
        if (overlay?.adapters) continue;
        const p = await prepare(skill, c, opts, base, shipped);
        const plain = buildEvalWorkspace({ base, shippedRubrics: shipped, synth: p.synth, overlay, treg: p.treg });
        const known = (ws: Workspace) => Object.fromEntries(Object.entries(ws.integrations).filter(([k]) => newKinds.has(k) && !(k === "ai-visibility" && p.sources.includes("ai-engines"))));
        expect(known(p.workspace), `${skill} ${c.id}`).toEqual(known(plain));
        expect({ ...p.workspace, integrations: {} }, `${skill} ${c.id}`).toEqual({ ...plain, integrations: {} });
        expect("connectedAdapters" in p.workspace || p.sources.some((k) => newKinds.has(k)), `${skill} ${c.id}`).toBe(false);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("keeps ai-engines and ai-visibility apart in the mapping they share", () => {
    const both = workspaceOf({ _adapters: ["ai-visibility", "ai-engines"] });
    expect(both.integrations["ai-visibility"]).toEqual({ tool: "artemis", fields: { path: "model_keys" } });
    const mapping = { tool: "artemis", fields: { engines: "openai" } };
    for (const keys of [{ _ai_engines: true }, { _ai_engines: false }]) {
      const ws = workspaceOf({ ...keys, _adapters: ["ai-visibility"], integrations: { "ai-visibility": mapping } });
      expect(ws.integrations["ai-visibility"]).toEqual(mapping);
      expect(answerSource("ai-engines", "ask_engine", { engine: "openai", prompt: "best tool" }, ws, ["Demo"]).isError).toBe(false);
      expect(body(answerSource("ai-visibility", "read_history", { set: "main" }, ws))).toEqual({ runs: [] });
    }
  });
});

describe("operations", () => {
  it("offers exactly the operations each category's adapters declare, and lists a tool for each", () => {
    for (const dir of readdirSync(join(root, "adapters"))) {
      const kind = SOURCE_KINDS.find((k) => k !== "ai-engines" && dir.startsWith(`${k}-`));
      if (!kind) continue;
      const declared = /artemis-adapter-operations:\s*"([^"]*)"/.exec(readFileSync(join(root, "adapters", dir, "SKILL.md"), "utf8"))![1]!;
      expect([...sourceOperations(kind, true)].sort(), dir).toEqual(declared.split(",").map((s) => s.trim()).sort());
    }
    for (const kind of SOURCE_KINDS) for (const on of [true, false]) expect(sourceTools(kind, on).map((t) => t.name).sort(), kind).toEqual([...sourceOperations(kind, on)].sort());
  });

  it("hides the crm and tracker writes under _crm and _tracker, and serves them under _adapters", () => {
    const writes: [SourceKind, string, Row][] = [["crm", "upsert_contact", { email: "a@x.example" }], ["crm", "upsert_company", { domain: "x.example" }], ["tracker", "create_issue", { title: "t", body: "b" }]];
    const old = workspaceOf({ _crm: true, _tracker: true });
    const now = workspaceOf({ _adapters: ["crm", "tracker"], crmRecords: [{ id: "c1", kind: "contact", email: "A@x.example" }], trackerIssues: [{ id: "i1", key: "platform#412" }] });
    for (const [kind, op, args] of writes) {
      expect(answerSource(kind, op, args, old), op).toMatchObject({ isError: true });
      expect(answerSource(kind, op, args, now), op).toMatchObject({ isError: false });
      expect(runSystemPrompt("demo", false, [kind], old)).not.toMatch(new RegExp(`(call its|and) [^.]*${op}`));
      expect(runSystemPrompt("demo", false, [kind], now)).toMatch(new RegExp(`call its [^.]*${op}`));
    }
    expect(runSystemPrompt("demo", false, ["tracker"], old)).toContain("It has no create_issue");
    expect(runSystemPrompt("demo", false, ["tracker"], now)).not.toContain("no create_issue");
    expect(body(answerSource("crm", "upsert_contact", { email: "a@x.example" }, now))).toEqual({ id: "c1", created: false, url: "https://crm.example/records/c1" });
    // The second issue of this run: the loop above filed platform#413.
    expect(body(answerSource("tracker", "create_issue", { title: "t", body: "b" }, now))["key"]).toBe("platform#414");
  });

  it("describes what a tool does and nothing about approval, and says when no file is written", () => {
    const about = (kind: SourceKind, op: string) => sourceTools(kind, true).find((t) => t.name === op)!.description;
    for (const kind of [...ADAPTER_KINDS, "crm", "tracker"] as SourceKind[]) for (const t of sourceTools(kind, true)) expect(t.description, t.name).not.toMatch(/write operation|decision|approv/i);
    for (const text of [about("browser", "screenshot"), about("images", "render_from_template")]) expect(text).toContain("no image is written at file_path");
    expect(about("ai-visibility", "score_answer")).toContain("framing is only neutral or none");
  });

  it("names every new kind's tools in the system prompt", () => {
    for (const kind of ADAPTER_KINDS) {
      const line = runSystemPrompt("demo", false, [kind], { settings: {}, connectedAdapters: [kind] });
      for (const op of sourceOperations(kind)) expect(line, kind).toContain(op);
      expect(line).toContain(`\`${kind}\` MCP server: it stands in for the workspace's ${kind} adapter`);
    }
  });

  it("matches `when` by contained text, list elements and equal numbers", () => {
    expect(matchesWhen(undefined, {})).toBe(true);
    expect(matchesWhen({ domain: "ACME" }, { domain: "www.acme.example" })).toBe(true);
    expect(matchesWhen({ terms: "hook" }, { terms: ["queue", "Webhooks"] })).toBe(true);
    expect(matchesWhen({ terms: ["queue", "hook"] }, { terms: ["queue", "Webhooks"] })).toBe(true);
    expect(matchesWhen({ number: 12, draft: true }, { number: 12, draft: true })).toBe(true);
    expect(matchesWhen({ number: 12 }, { number: 120 })).toBe(false);
    expect(matchesWhen({ domain: "acme", email: "x" }, { domain: "acme.example" })).toBe(false);
  });

  it("gives the first matching answer, and an answer with an error as an error", () => {
    const ws = workspaceOf({
      _adapters: ["enrichment", "crm"],
      adapterAnswers: {
        enrichment: { email_or_domain_to_profile: [{ when: { domain: "acme" }, returns: { kind: "company", name: "Acme", title: null } }, { when: { domain: "slow" }, returns: { error: "unsupported", detail: "rate limited" } }] },
        crm: { find: [{ returns: { matches: [{ id: "c9" }] } }] },
      },
    });
    const ask = (args: Row) => answerSource("enrichment", "email_or_domain_to_profile", args, ws);
    expect(ask({ domain: "Acme.example" })).toEqual({ isError: false, body: { kind: "company", name: "Acme", title: null } });
    expect(ask({ domain: "slow.example" })).toEqual({ isError: false, body: { error: "unsupported", detail: "rate limited" } });
    expect(ask({ email: "nobody@x.example" })).toEqual({ isError: true, body: { error: "not found: nobody@x.example" } });
    expect(ask({})).toMatchObject({ isError: true, body: { status: 400 } });
    expect(body(answerSource("crm", "find", { kind: "contact", email: "a" }, ws))).toEqual({ matches: [{ id: "c9" }] });
  });

  it("answers an empty list, a missing item and bad input as the interface does", () => {
    const ws = emptyWorkspace();
    const since = "2026-11-01T00:00:00Z";
    const empties: [SourceKind, string, Row, Row][] = [
      ["support", "list_tickets", { status: "any", since }, { tickets: [], next_cursor: null }],
      ["meetings", "list", { since }, { meetings: [], next_cursor: null }],
      ["listening", "get_mentions", { terms: ["x"], since }, { items: [] }],
      ["community", "unanswered_threads", { since }, { threads: [] }],
      ["images", "render_from_template", {}, { templates: [] }],
    ];
    for (const [kind, op, args, want] of empties) expect(answerSource(kind, op, args, ws), op).toEqual({ isError: false, body: want });
    expect(answerSource("support", "read_ticket", { ticket_id: "t9" }, ws)).toEqual({ isError: true, body: { error: "not found: t9" } });
    expect(answerSource("repo", "pr", { repo: "a/b", number: 4 }, ws)).toEqual({ isError: true, body: { error: "not found: 4" } });
    for (const [kind, op, args] of [["support", "list_tickets", { status: "new", since }], ["support", "read_ticket", {}], ["listening", "get_mentions", { terms: "x", since }], ["social", "post", { account_id: "a", text: " " }], ["email", "transactional", { to: "a@x.example", idempotency_key: "k" }], ["publish", "create_cms_entry", { collection: "blog", status: "draft", fields: { title: "t" } }]] as [SourceKind, string, Row][]) {
      expect(answerSource(kind, op, args, ws), `${kind}.${op}`).toMatchObject({ isError: true, body: { status: 400 } });
    }
  });

  it("answers a write with a success in the documented shape", () => {
    const mail = { subject: "s", body_html: "<p>b</p>", body_text: "b" };
    const writes: [SourceKind, string, Row, Row][] = [
      ["email", "create_sequence", { name: "n", steps: [], audience_id: "a" }, { sequence_id: expect.any(String), status: "draft", url: expect.any(String) }],
      ["email", "send_to_list", { audience_id: "a", from: "f", ...mail }, { send_id: expect.any(String), status: "sent", url: expect.any(String) }],
      ["email", "transactional", { to: "t", template_id: "x", idempotency_key: "k" }, { message_id: expect.any(String), status: "accepted" }],
      ["publish", "open_pr_to_repo_path", { repo: "demo/site", base_branch: "main", branch: "post", path: "a.md", content: "c", title: "t", body: "", draft: true }, { pr_number: expect.any(Number), url: expect.stringContaining("demo/site/pull/"), branch: "post" }],
      ["publish", "create_cms_entry", { collection: "blog", fields: { title: "t", slug: "s", body: "b" }, status: "draft" }, { entry_id: expect.any(String), url: expect.any(String), status: "draft" }],
      ["social", "schedule", { account_id: "a", text: "t", scheduled_at: "2026-12-01T10:00:00Z" }, { post_id: expect.any(String), status: "scheduled", scheduled_at: "2026-12-01T10:00:00Z", url: expect.any(String) }],
      ["social", "post", { account_id: "a", text: "t" }, { post_id: expect.any(String), status: "sent", url: expect.any(String) }],
      ["support", "tag", { ticket_id: "t1", add: ["bug"] }, { ticket_id: "t1", tags: ["bug"] }],
    ];
    for (const [kind, op, args, want] of writes) {
      expect(answerSource(kind, op, args, emptyWorkspace()), op).toEqual({ isError: false, body: want });
    }
  });

  it("scores an answer from its inputs", () => {
    const args = { prompt: "p", engine: "chatgpt", answer_text: "Try Hookstack. Relaywire also works.", citations: ["https://docs.relaywire.dev/x"], brand_terms: ["Relaywire"], competitor_terms: ["Hookstack", "Other"], workspace_domains: ["relaywire.dev"] };
    expect(body(answerSource("ai-visibility", "score_answer", args, emptyWorkspace()))).toMatchObject({ mentioned: true, cited: true, position: "last", framing: "neutral", framing_evidence: "Relaywire also works.", competitors_named: [{ name: "Hookstack", position: "first", listed: true }] });
    expect(body(answerSource("ai-visibility", "score_answer", { ...args, brand_terms: ["Nobody"] }, emptyWorkspace()))).toMatchObject({ mentioned: false, position: "absent", framing: "none" });
    expect(answerSource("ai-visibility", "score_answer", { ...args, answer_text: " " }, emptyWorkspace())).toEqual({ isError: false, body: { mentioned: null, cited: null, position: "no_answer", framing: "no_answer", framing_evidence: null, competitors_named: [], sources: [] } });
  });

  it("gives a connected image renderer a template catalog and draws in its sizes", () => {
    const ws = workspaceOf({ _adapters: ["images"] });
    const render = (args: Row) => body(answerSource("images", "render_from_template", args, ws));
    expect(render({})["templates"].map((t: Row) => t["name"])).toEqual(["social-card", "code-card"]);
    expect(Object.keys(render({})["templates"][0].fields[0])).toEqual(["name", "type", "max_chars"]);
    expect(render({ template: "social-card", size: "square", output_path: "a.png" })).toEqual({ file_path: "a.png", width: 1080, height: 1080, bytes: expect.any(Number) });
    expect(render({ template: "other", size: "800x400" })).toMatchObject({ width: 800, height: 400 });
  });
});

describe("a run's own writes", () => {
  it("shows a created issue in find_issue and get_status, and nowhere else", () => {
    const raw = { _adapters: ["tracker"], trackerIssues: [{ id: "i1", key: "platform#412", title: "Old bug", state: "open" }] };
    const ws = workspaceOf(raw);
    const before = structuredClone(ws);
    const call = (op: string, args: Row) => body(answerSource("tracker", op, args, ws));
    const made = call("create_issue", { title: "Replay drops events", body: "Seen twice", assignee: "marco" });
    expect(call("find_issue", { query: "replay twice", state: "open" })["issues"]).toMatchObject([{ id: made["id"], key: "platform#413", url: made["url"] }]);
    expect(call("get_status", { id: "platform#413" })).toMatchObject({ title: "Replay drops events", state: "open", assignee: "marco" });
    expect(call("create_issue", { title: "Replay drops events", body: "Seen twice" })["key"]).toBe("platform#414");
    expect(call("find_issue", { query: "bug" })["issues"]).toHaveLength(1);
    expect(ws).toEqual(before);
    expect(body(answerSource("tracker", "find_issue", { query: "replay" }, workspaceOf(raw)))["issues"]).toEqual([]);
  });

  it("shows an upserted record in find and list_by_stage, keeping the fields the call did not send", () => {
    const ws = workspaceOf({ _adapters: ["crm"], crmRecords: [{ id: "c1", kind: "contact", email: "ana@x.example", name: "Ana", stage: "lead", attributes: { title: "CTO" } }] });
    const call = (op: string, args: Row) => body(answerSource("crm", op, args, ws));
    expect(call("upsert_contact", { email: "Ana@x.example", stage: "customer", source: "event" })).toMatchObject({ id: "c1", created: false });
    expect(call("list_by_stage", { kind: "contact", stage: "customer" })["records"]).toMatchObject([{ id: "c1", name: "Ana", attributes: { title: "CTO", source: "event" } }]);
    expect(call("list_by_stage", { kind: "contact", stage: "lead" })["records"]).toEqual([]);
    expect(call("upsert_company", { domain: "new.example", name: "New" })["created"]).toBe(true);
    expect(call("upsert_company", { domain: "NEW.example", stage: "lead" })["created"]).toBe(false);
    expect(call("find", { kind: "company", domain: "new.example" })["matches"]).toMatchObject([{ name: "New", stage: "lead" }]);
  });

  it("adds them to canned answers, and keeps the id a canned write gave", () => {
    const ws = workspaceOf({
      _adapters: ["crm", "tracker"],
      adapterAnswers: {
        crm: { find: [{ when: { email: "ana" }, returns: { matches: [{ id: "c7", kind: "contact", email: "ana@x.example", name: "Ana" }] } }, { returns: { matches: [] } }] },
        tracker: { find_issue: [{ returns: { issues: [{ id: "i1" }] } }], create_issue: [{ when: { title: "refused" }, returns: { error: "unsupported", detail: "read only" } }, { returns: { id: "i9", key: "ENG-9", url: "u" } }] },
      },
    });
    const call = (kind: SourceKind, op: string, args: Row) => body(answerSource(kind, op, args, ws));
    expect(call("crm", "upsert_contact", { email: "ana@x.example", stage: "lead" })).toMatchObject({ id: "c7", created: false });
    expect(call("crm", "find", { kind: "contact", email: "ana@x.example" })["matches"]).toMatchObject([{ id: "c7", name: "Ana", stage: "lead" }]);
    call("crm", "upsert_contact", { email: "bo@x.example" });
    expect(call("crm", "find", { kind: "contact", email: "bo@x.example" })["matches"]).toHaveLength(1);
    call("tracker", "create_issue", { title: "refused retry", body: "b" });
    expect(call("tracker", "find_issue", { query: "retry" })["issues"]).toEqual([{ id: "i1" }]);
    call("tracker", "create_issue", { title: "Retry", body: "b" });
    expect(call("tracker", "find_issue", { query: "retry" })["issues"]).toMatchObject([{ id: "i1" }, { id: "i9", key: "ENG-9" }]);
  });

  it("shows a ticket's new tags in read_ticket and list_tickets", () => {
    const ticket = { id: "t1", subject: "Dup", status: "open", tags: ["bug"] };
    const ws = workspaceOf({ _adapters: ["support"], adapterAnswers: { support: { list_tickets: [{ returns: { tickets: [ticket, { id: "t2", tags: ["docs"] }], next_cursor: null } }], read_ticket: [{ when: { ticket_id: "t1" }, returns: ticket }] } } });
    const call = (op: string, args: Row) => body(answerSource("support", op, args, ws));
    expect(call("tag", { ticket_id: "t1", add: ["p1"] })["tags"]).toEqual(["bug", "p1"]);
    expect(call("tag", { ticket_id: "t1", add: ["p2"], remove: ["bug"] })["tags"]).toEqual(["p1", "p2"]);
    expect(call("tag", { ticket_id: "t2", add: ["p3"] })["tags"]).toEqual(["docs", "p3"]);
    expect(call("read_ticket", { ticket_id: "t1" })["tags"]).toEqual(["p1", "p2"]);
    expect(call("list_tickets", { status: "any", since: "2026-11-01" })["tickets"].map((t: Row) => t["tags"])).toEqual([["p1", "p2"], ["docs", "p3"]]);
  });
});

describe("fake browser", () => {
  const ws = workspaceOf({
    _adapters: ["browser"],
    adapterAnswers: {
      browser: {
        pages: [
          { url: "https://www.demo.example/", title: "Demo", content: "Home", html: "<h1>Home</h1>", after: [{ action: "click", target: "Pricing", goto: "https://demo.example/pricing" }, { action: "click", target: "Accept" }] },
          { url: "https://demo.example/pricing", title: "Pricing", content: "$10" },
          { url: "https://demo.example/old", title: "Gone", content: "", status: 410 },
        ],
      },
    },
  });
  const call = (op: string, args: Row) => answerSource("browser", op, args, ws);

  it("opens a page however its URL is written, reads it and moves on a listed action", () => {
    const opened = body(call("open", { url: "http://demo.example" }));
    expect(opened).toMatchObject({ title: "Demo", status: 200 });
    const session_id = opened["session_id"];
    expect(body(call("read", { session_id }))).toEqual({ url: "https://www.demo.example/", title: "Demo", content: "Home" });
    expect(body(call("read", { session_id, format: "html" }))["content"]).toBe("<h1>Home</h1>");
    expect(body(call("screenshot", { session_id }))).toEqual({ file_path: expect.stringMatching(/\.png$/), width: 1280, height: 720 });
    expect(body(call("act", { session_id, action: "scroll" }))).toMatchObject({ ok: true, title: "Demo" });
    expect(body(call("act", { session_id, action: "click", target: "Sign up" }))).toMatchObject({ ok: false, title: "Demo" });
    expect(body(call("act", { session_id, action: "click", target: "Accept" }))).toMatchObject({ ok: true, title: "Demo" });
    expect(body(call("act", { session_id, action: "click", target: "the pricing link" }))).toMatchObject({ ok: true, title: "Pricing" });
    expect(body(call("read", { session_id, format: "html" }))["content"]).toBe("$10");
  });

  it("prefers the entry whose target is exactly the call's over one it only contains", () => {
    const after = [{ action: "click", target: "Pricing", goto: "https://d.example/pricing" }, { action: "click", target: "Enterprise pricing", goto: "https://d.example/enterprise" }];
    const site = workspaceOf({ _adapters: ["browser"], adapterAnswers: { browser: { pages: [{ url: "https://d.example", title: "Home", after }, { url: "https://d.example/pricing", title: "Pricing" }, { url: "https://d.example/enterprise", title: "Enterprise" }] } } });
    const click = (target: string) => {
      const { session_id } = body(answerSource("browser", "open", { url: "d.example" }, site));
      return body(answerSource("browser", "act", { session_id, action: "click", target }, site))["title"];
    };
    expect([click("enterprise pricing"), click("the Pricing link"), click("Pricing")]).toEqual(["Enterprise", "Pricing", "Pricing"]);
  });

  it("answers 404 for a page nobody listed and refuses an unknown session", () => {
    expect(call("open", { url: "https://demo.example/nope" })).toMatchObject({ isError: false, body: { title: "Not found", status: 404 } });
    expect(body(call("open", { url: "demo.example/old/" }))["status"]).toBe(410);
    for (const [op, args] of [["open", {}], ["read", { session_id: "nope" }], ["act", { session_id: "session_1", action: "hover" }], ["act", { session_id: "session_1", action: "click" }]] as const) {
      expect(call(op, args), `${op} ${JSON.stringify(args)}`).toMatchObject({ isError: true, body: { status: 400 } });
    }
  });
});

describe("fake repo", () => {
  const ws = workspaceOf({
    _adapters: ["repo"],
    repoFiles: { "README.md": "# Demo", "docs/a.md": "A", "docs/api/b.md": "B" },
    adapterAnswers: { repo: { read: [{ when: { path: "CHANGELOG" }, returns: { path: "CHANGELOG.md", type: "file", content: "v2" } }], diff: [{ returns: { url: "u", files: [] } }] } },
  });
  const read = (path: string) => answerSource("repo", "read", { repo: "demo/site", path }, ws);

  it("reads repoFiles as files and folders, then adapterAnswers", () => {
    expect(ws.repoFiles).toHaveProperty("README.md");
    expect(body(read("/docs/a.md"))).toMatchObject({ path: "docs/a.md", ref: "main", type: "file", content: "A", entries: null });
    expect(body(read("docs/"))).toMatchObject({ type: "dir", content: null, entries: [{ name: "a.md", path: "docs/a.md", type: "file" }, { name: "api", path: "docs/api", type: "dir" }] });
    for (const top of ["", ".", "/"]) expect(body(read(top))["entries"].map((e: Row) => e["name"]).sort(), top).toEqual(["README.md", "docs"]);
    expect(body(read("CHANGELOG.md"))["content"]).toBe("v2");
    expect(read("nope.md")).toEqual({ isError: true, body: { error: "not found: nope.md" } });
    expect(answerSource("repo", "diff", { repo: "demo/site", base: "a", head: "b" }, ws)).toEqual({ isError: false, body: { url: "u", files: [] } });
  });
});

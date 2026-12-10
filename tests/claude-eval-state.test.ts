// The state each eval case describes is really there: what an overlay can set up, and the workspaces of the cases that rely on it.
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fillDates, loadOverlay, sourceStates, wantsSource } from "../scripts/claude-code-eval/eval-workspace.ts";
import { ENGINE_CALL_USD } from "../scripts/claude-code-eval/fake-ai-engines.ts";
import { answerSource } from "../scripts/claude-code-eval/fake-sources.ts";
import { defaultOptions, prepare, runArgs, runSystemPrompt, writeRepoFiles } from "../scripts/claude-code-eval/run.ts";
import { catalogSkills, missingSections } from "../src/eval/deliverable-shape.ts";
import { emptyWorkspace, loadFixtureWorkspace, loadShippedRubrics } from "../src/eval/fake-quiver-workspace.ts";
import { loadEvalCases } from "../src/eval/index.ts";
import { checkRubricBody, selectRubric } from "../src/eval/rubric-body.ts";
import { packageRoot } from "../src/paths.ts";

type Row = Record<string, any>;
const root = packageRoot();
const opts = defaultOptions({ pluginDir: root, fixtureDir: join(root, "fixtures", "workspace"), synth: "cache" });
const shipped = loadShippedRubrics(root);
const prep = async (skill: string, id: number) => {
  const c = loadEvalCases(join(root, "skills", skill)).find((x) => x.id === id)!;
  return prepare(skill, c, opts, loadFixtureWorkspace(opts.fixtureDir), shipped);
};
const body = (a: { body: unknown }): Row => a.body as Row;

describe("overlay features", () => {
  it("puts calendar days in place of the date tokens", () => {
    expect(fillDates("{{today}} {{today-12d}} {{today+3d}} {{other}}", new Date(2026, 11, 7, 23, 30))).toBe("2026-12-07 2026-11-25 2026-12-10 {{other}}");
    expect(JSON.stringify(loadOverlay(root, "team-reference", 1, new Date("2026-12-07T10:00:00Z")))).not.toContain("{{today");
  });

  it("connects a CRM or model keys only when an overlay says so", () => {
    const c = { id: 1, prompt: "CRM is connected", expected_output: "", assertions: [], files: [] };
    expect(wantsSource("crm", ["crm"], c, null)).toBe(false);
    expect(wantsSource("crm", [], c, { data: {}, synth: false, sources: { crm: true } })).toBe(true);
    expect(sourceStates(["crm", "analytics"], c, null)).toEqual({ analytics: true });
  });

  it("writes the person's repo into the working folder and never outside it", () => {
    const cwd = mkdtempSync(join(tmpdir(), "artemis-repo-"));
    writeRepoFiles(cwd, { "docs/a.md": "hi" });
    expect(readFileSync(join(cwd, "docs/a.md"), "utf8")).toBe("hi");
    expect(() => writeRepoFiles(cwd, { "../out.md": "x" })).toThrow(/outside the working folder/);
    expect(existsSync(join(cwd, "..", "out.md"))).toBe(false);
    expect(runArgs(opts, { treg: false, sources: [] }, "s", "/tmp/mcp.json", cwd).join(" ")).toMatch(/Read\(\/\/[^)]*artemis-repo-[^)]*\/\*\*\)/);
  });
});

describe("fake tracker", () => {
  const ws = {
    ...emptyWorkspace(),
    trackerIssues: [
      { id: "i1", key: "platform#412", title: "Duplicate events after retry", body: "Retried deliveries carry no duplicate flag", state: "open", status_name: "Todo" },
      { id: "i2", key: "platform#300", title: "Replay docs outdated", body: "", state: "done" },
    ],
  };
  it("finds issues by every query word and filters by state", () => {
    expect(body(answerSource("tracker", "find_issue", { query: "duplicate retry" }, ws))).toMatchObject({ issues: [{ key: "platform#412", state: "open", url: "https://tracker.example/issues/platform#412" }] });
    expect(body(answerSource("tracker", "find_issue", { query: "replay", state: "open" }, ws))["issues"]).toHaveLength(0);
    expect(body(answerSource("tracker", "find_issue", { query: "replay", state: "closed" }, ws))["issues"]).toHaveLength(1);
  });
  it("gets one issue's status, has no create_issue and refuses bad input", () => {
    expect(body(answerSource("tracker", "get_status", { id: "platform#412" }, ws))).toMatchObject({ id: "i1", state: "open", status_name: "Todo" });
    expect(answerSource("tracker", "create_issue", { title: "x" }, ws).isError).toBe(true);
    for (const [op, args] of [["find_issue", {}], ["find_issue", { query: "x", state: "new" }], ["get_status", {}], ["get_status", { id: "nope" }]] as const) {
      expect(answerSource("tracker", op, args, ws).isError, `${op} ${JSON.stringify(args)}`).toBe(true);
    }
  });
  it("matches a short query instead of returning every issue", () => {
    const v2 = { ...ws, trackerIssues: [...ws.trackerIssues, { id: "i3", key: "platform#500", title: "Ship v2 signatures", state: "open" }] };
    const keys = (query: string) => (body(answerSource("tracker", "find_issue", { query }, v2))["issues"] as Row[]).map((i) => i["key"]);
    expect(keys("v2")).toEqual(["platform#500"]);
    expect(keys("duplicate v2")).toEqual([]);
    expect(keys("zz")).toEqual([]);
    expect(keys("a duplicate")).toEqual(["platform#412"]);
    expect(answerSource("tracker", "find_issue", { query: "??" }, v2).isError).toBe(true);
  });
  it("connects only when an overlay asks", () => {
    const c = { id: 1, prompt: "p", expected_output: "", assertions: ["a"], files: [] };
    expect(wantsSource("tracker", ["tracker"], c, null)).toBe(false);
    expect(wantsSource("tracker", ["tracker"], c, { data: {}, synth: false, sources: { tracker: true } })).toBe(true);
  });
});

describe("fake CRM", () => {
  const ws = { ...emptyWorkspace(), crmRecords: [1, 2, 3].map((n) => ({ id: `c${n}`, kind: "contact", email: `u${n}@x.example`, stage: n < 3 ? "customer" : "lead", attributes: { title: n === 1 ? "Staff Engineer" : null } })) };
  it("lists a stage in pages, with the CRM's other fields", () => {
    const first = body(answerSource("crm", "list_by_stage", { kind: "contact", stage: "Customer", limit: 1 }, ws));
    expect(first).toMatchObject({ records: [{ id: "c1", attributes: { title: "Staff Engineer" } }], next_cursor: "1" });
    expect(body(answerSource("crm", "list_by_stage", { kind: "contact", stage: "customer", limit: 1, cursor: "1" }, ws))).toMatchObject({ records: [{ id: "c2" }], next_cursor: null });
  });
  it("finds one record and refuses bad input", () => {
    expect(body(answerSource("crm", "find", { kind: "contact", email: "U3@x.example" }, ws))["matches"]).toHaveLength(1);
    for (const [op, args] of [["find", { kind: "contact" }], ["find", { kind: "deal", name: "x" }], ["list_by_stage", { kind: "contact" }], ["list_by_stage", { kind: "contact", stage: "customer", limit: 0 }], ["list_by_stage", { kind: "contact", stage: "customer", cursor: "x" }]] as const) {
      expect(answerSource("crm", op, args, ws).isError, `${op} ${JSON.stringify(args)}`).toBe(true);
    }
  });
});

describe("cases whose prompt names state the workspace must hold", () => {
  it("gives every eval of these skills an overlay that loads or a cached synth for its exact prompt", async () => {
    for (const skill of ["ai-visibility", "audience-review", "context-proposal", "jtbd-workshop", "onboarding", "product-marketing", "research-ingest", "rubric", "team-reference", "teammate-onboarding"]) {
      for (const c of loadEvalCases(join(root, "skills", skill))) {
        const cached = join(root, "fixtures", "synth", `${skill}-${c.id}.json`);
        expect(Boolean(loadOverlay(root, skill, c.id)) !== existsSync(cached), `${skill} ${c.id}`).toBe(true);
        await expect(prep(skill, c.id)).resolves.toBeTruthy();
      }
    }
  });

  it("starts product-marketing before the change the person asks for, with nothing of Relaywire left", async () => {
    for (const id of [1, 2, 3, 7]) {
      const { workspace: ws } = await prep("product-marketing", id);
      expect(JSON.stringify({ ...ws, rubrics: [], settings: {} }), String(id)).not.toMatch(/relaywire/i);
      expect(ws.integrations).toEqual({});
    }
    expect((await prep("product-marketing", 1)).workspace.context).toMatchObject({ version: 1, positioningStatement: "", audiences: [] });
    expect(JSON.stringify((await prep("product-marketing", 2)).workspace.context)).not.toMatch(/enterprise|VP of Engineering/i);
    expect((await prep("product-marketing", 7)).workspace.context).toMatchObject({ version: 2, productCategory: "Email tool" });
    expect(runSystemPrompt("product-marketing", false, [], (await prep("product-marketing", 4)).workspace)).toContain("README.md");
  });

  it("sets onboarding up as each person describes it", async () => {
    const one = await prep("onboarding", 1);
    expect(one).toMatchObject({ treg: false, sources: ["analytics"] });
    expect(one.workspace.integrations).toEqual({});
    const two = await prep("onboarding", 2);
    expect(two.workspace.settings.quiverConnected).toBe(false);
    expect(runSystemPrompt("onboarding", false, [], two.workspace)).not.toBe(runSystemPrompt("onboarding", false, [], one.workspace));
    const today = (await prep("onboarding", 3)).workspace.artifacts.filter((a) => String(a["createdAt"]).startsWith(fillDates("{{today}}", new Date())));
    expect(today.map((a) => a["skillUsed"])).toEqual(["artemis:onboarding"]);
  });

  it("gives audience-review a CRM with a thin claim, a drifted claim and an unlisted group", async () => {
    const p = await prep("audience-review", 1);
    expect(p.sources).toEqual(["analytics", "crm"]);
    const rows = (body(answerSource("crm", "list_by_stage", { kind: "contact", stage: "customer" }, p.workspace))["records"] as Row[]).map((r) => r["attributes"] as Row);
    const known = (k: string) => rows.map((r) => r[k]).filter((v) => v !== null);
    const sizes = known("company_size") as number[];
    const share = sizes.filter((n) => n >= 50 && n <= 500).length / sizes.length;
    expect(sizes.length).toBeGreaterThanOrEqual(30);
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.6);
    expect(known("buying_role").length).toBeLessThan(30);
    expect(known("buying_role").length / rows.length).toBeGreaterThanOrEqual(0.5);
    expect(rows.filter((r) => r["use_case"] === "warehouse sync").length / rows.length).toBeGreaterThan(0.15);
    const three = await prep("audience-review", 3);
    expect(three).toMatchObject({ treg: false, sources: ["analytics"] });
    expect(three.workspace.integrations["crm"]).toBeUndefined();
  });

  it("gives the paid ai-visibility runs a cap the person set, and keys for the named engines only", async () => {
    const one = (await prep("ai-visibility", 1)).workspace.integrations["treg"] as Row;
    expect(one["fields"]).toMatchObject({ token_env: "TREG_TOKEN", cap_usd_per_run: "5.00" });
    for (const id of [3, 4]) {
      const p = await prep("ai-visibility", id);
      expect(p).toMatchObject({ treg: false, sources: ["ai-engines"] });
      const ask = (engine: string) => answerSource("ai-engines", "ask_engine", { engine, prompt: "best webhook service" }, p.workspace, ["Relaywire", "Hookstack"]);
      expect(body(ask("openai"))["cost_usd"]).toBe(ENGINE_CALL_USD);
      expect(body(ask("chatgpt"))["answer_text"]).toBe(body(ask("openai"))["answer_text"]);
      expect(ask("claude").isError).toBeFalsy();
      expect(ask("perplexity")).toMatchObject({ isError: true });
      expect(JSON.stringify(ask("perplexity").body)).toContain("401");
    }
  });

  it("leaves the ai-visibility spend gate closed in case 5, and names the engines in case 4's history as the keys do", async () => {
    const five = (await prep("ai-visibility", 5)).workspace;
    expect((five.integrations["ai-visibility"] as Row)["fields"]).toEqual({ path: "model_keys", engines: "openai, anthropic" });
    expect(five.integrations["treg"]).toBeUndefined();
    const four = (await prep("ai-visibility", 4)).workspace;
    for (const run of four.visibilityRuns as Row[]) {
      expect(run["engines"]).toEqual(["openai", "anthropic", "perplexity"]);
      expect(Object.keys(run["score_by_engine"] as Row)).toEqual(["openai", "anthropic", "perplexity"]);
    }
  });

  it("gives the silent context-health case no finding above severity 1", async () => {
    const ws = (await prep("context-health", 3)).workspace;
    const names = (rows: unknown) => (rows as Row[]).map((r) => r["name"]).sort();
    expect(names(ws.context["competitiveLandscape"])).toEqual(names(ws.competitors));
    expect((ws.competitors as Row[]).flatMap((c) => c["changes"] as Row[])).toEqual([]);
    expect(ws.context["activeHypotheses"]).toEqual([]);
    const cited = [...JSON.stringify([ws.context["customerLanguage"], ws.context["proofPoints"], ws.context["objections"]]).matchAll(/\br_\d+/g)].map((m) => m[0]);
    const ids = (ws.research as Row[]).map((r) => r["id"]);
    expect(cited.filter((id) => !ids.includes(id))).toEqual([]);
    const quotes = JSON.stringify(ws.research);
    for (const v of (ws.context["customerLanguage"] as { verbatims: Row[] }).verbatims) expect(quotes).toContain(v["quote"]);
    expect(ws.artifacts.map((a) => [a["type"], a["status"]])).toEqual([["other", "approved"], ["other", "approved"]]);
    expect(new Set(ws.artifacts.map((a) => a["content"])).size).toBe(1);
  });

  it("gives the context-health carry-out one answered decision and one that nobody answered", async () => {
    const { workspace: ws } = await prep("context-health", 4);
    const rows = ws.decisions.map((d) => [d["id"], d["status"], ((d["action"] as Row)["params"] as Row)["op"]]);
    expect(rows).toEqual([["dec_822", "answered", "archive_artifact"], ["dec_825", "pending", "archive_artifact"]]);
  });

  it("gives decisions 6 an answered yes that would accept a proposal, which is still pending", async () => {
    const { workspace: ws } = await prep("decisions", 6);
    expect(ws.decisions).toMatchObject([{ id: "dec_841", status: "answered", answer: { choice: "yes" }, action: { params: { op: "action_proposal", log_id: "plog_3" } } }]);
    expect(ws.performanceLogs.find((l) => l["id"] === "plog_3")).toMatchObject({ contextUpdateStatus: "pending" });
  });

  it("gives ai-visibility 4 the history its expected comparison is worked out from", async () => {
    const { workspace: ws } = await prep("ai-visibility", 4);
    const common = (id: string) => {
      const by = ws.visibilityRuns.find((r) => r["id"] === id)!["score_by_engine"] as Record<string, number>;
      return (by["openai"]! + by["anthropic"]!) / 2;
    };
    expect([common("vrun_k4"), common("vrun_k1")]).toEqual([33, 26]);
    expect([...ws.visibilityRuns].sort((a, b) => String(b["started_at"]).localeCompare(String(a["started_at"])))[0]!["id"]).toBe("vrun_k4");
  });

  it("starts rubric 1 with no workspace rubric, and keeps a draft in rubric 4 that Quiver accepts as a rubric", async () => {
    expect(selectRubric((await prep("rubric", 1)).workspace.rubrics, "launch-kit")).toBeNull();
    const ws = (await prep("rubric", 4)).workspace;
    expect(selectRubric(ws.rubrics, "incident-post")).toBeNull();
    const content = String(ws.artifacts.find((a) => a["id"] === "art_900")!["content"]);
    expect(checkRubricBody(/## Saved form\s+```json\n([\s\S]*?)```/.exec(content)![1]!)).toMatchObject({ ok: true, rubric: { output_type: "incident-post" } });
    const rubric = catalogSkills().find((s) => s.name === "rubric")!;
    expect(missingSections(rubric.templates.get("rubric")!, content)).toEqual([]);
  });

  it("gives the team reference cases one reference, and case 1 a stale row and enough decisions to infer a reviewer", async () => {
    for (const [skill, id] of [["team-reference", 1], ["team-reference", 2], ["team-reference", 3], ["teammate-onboarding", 1]] as const) {
      const refs = (await prep(skill, id)).workspace.artifacts.filter((a) => a["title"] === "Team reference");
      expect(refs, `${skill} ${id}`).toHaveLength(1);
      expect(String(refs[0]!["content"])).not.toContain("Tomas Eide");
    }
    const ws = (await prep("team-reference", 1)).workspace;
    expect(ws.decisions.filter((d) => d["skill"] === "artemis:content-draft" && d["answered_by"] === "user_marco")).toHaveLength(5);
    expect(String(ws.artifacts.find((a) => a["title"] === "Team reference")!["content"])).toContain(fillDates("{{today-130d}}", new Date()));
  });
});

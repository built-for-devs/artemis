// The fake Quiver's Scorecard tools, and the example snapshots the scorecard-snapshot skill ships.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FakeQuiver } from "../src/eval/fake-quiver.ts";
import { gtmSnapshotSchema } from "../src/eval/fake-quiver-snapshots.ts";
import { emptyWorkspace, type Workspace } from "../src/eval/fake-quiver-workspace.ts";
import { evalRegistry, loadEvalCases } from "../src/eval/index.ts";
import { loadSkill, resolvePluginPaths } from "../src/skills/loader.ts";
import { loadOverlay } from "../scripts/claude-code-eval/eval-workspace.ts";

type Row = Record<string, any>;
const NOW = new Date("2026-12-08T10:00:00Z");
const repo = resolvePluginPaths(undefined);
const dir = join(repo.skills, "scorecard-snapshot");

const fake = (over: Partial<Workspace> = {}) => new FakeQuiver({ ...emptyWorkspace(), gtmSnapshots: [], ...over }, { now: () => NOW });
const revenue = (over: Row = {}): Row => ({ totalRevenue: { status: "found", value: 100, currency: "USD", source: "Stripe", definition: "Monthly recurring revenue on the last day", ...over } });
const november = (over: Row = {}): Row => ({ period: "monthly", period_start: "2026-11-01", period_end: "2026-11-30", sections: { revenue: revenue() }, ...over });

function jsonBlocks(file: string): Row[] {
  return [...readFileSync(join(dir, "references", file), "utf8").matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]!) as Row);
}

describe("fake Scorecard tools", () => {
  it("exist only in a workspace with a snapshot list", () => {
    const names = (q: FakeQuiver) => q.listTools().map((t) => t.name).filter((n) => n.includes("gtm_snapshot"));
    expect(names(new FakeQuiver(emptyWorkspace()))).toEqual([]);
    expect(names(fake()).sort()).toEqual(["get_gtm_snapshot", "list_gtm_snapshots", "save_gtm_snapshot"]);
  });

  it("saves, reads back the latest, and lists without numbers", async () => {
    const q = fake();
    expect(JSON.parse((await q.callTool("get_gtm_snapshot", { period: "monthly" })).text)).toEqual({ snapshot: null });
    const saved = JSON.parse((await q.callTool("save_gtm_snapshot", november())).text);
    expect(saved).toMatchObject({ replaced: false, sections_on: ["revenue"], saved_by: "user_tessa" });
    expect(JSON.parse((await q.callTool("get_gtm_snapshot", {})).text).snapshot.sections).toEqual({ revenue: revenue() });
    expect(JSON.parse((await q.callTool("list_gtm_snapshots", {})).text).snapshots[0]).not.toHaveProperty("sections");
    expect(JSON.parse((await q.callTool("save_gtm_snapshot", november())).text)).toMatchObject({ id: saved.id, replaced: true });
    expect(q.writes.map((w) => w.tool)).toEqual(["save_gtm_snapshot", "save_gtm_snapshot"]);
  });

  it("refuses other dates on the same UTC day, and takes a past period on its own day", async () => {
    const q = fake();
    await q.callTool("save_gtm_snapshot", november());
    const october = { period_start: "2026-10-01", period_end: "2026-10-31" };
    const refused = await q.callTool("save_gtm_snapshot", november(october));
    expect(refused).toMatchObject({ isError: true, text: expect.stringContaining("is in the way") });
    expect(q.writes).toHaveLength(1);
    expect((await q.callTool("save_gtm_snapshot", november({ ...october, captured_at: "2026-11-01T12:00:00Z" }))).isError).toBe(false);
    expect(JSON.parse((await q.callTool("get_gtm_snapshot", {})).text).snapshot.period_start).toBe("2026-11-01");
  });

  it("never lets an agent key replace a person's snapshot", async () => {
    const there = { ...november(), id: "gtm_p", captured_at: "2026-12-08T01:00:00Z", saved_by: "user_tessa", run_id: null, schema_version: 1 };
    const refused = await fake({ gtmSnapshots: [there], settings: { agentKey: true } }).callTool("save_gtm_snapshot", november());
    expect(refused).toMatchObject({ isError: true, text: expect.stringContaining("an agent key cannot replace it") });
    const own = { ...there, saved_by: "agent:tok_9" };
    expect((await fake({ gtmSnapshots: [own], settings: { agentKey: true } }).callTool("save_gtm_snapshot", november())).isError).toBe(false);
  });

  it("reads captured_at now as today in UTC, so a fixture conflicts whatever the time zone", async () => {
    const there = { ...november({ period_start: "2026-09-01", period_end: "2026-09-30" }), id: "gtm_s", captured_at: "now", saved_by: "user_tessa" };
    const q = fake({ gtmSnapshots: [there] });
    expect(JSON.parse((await q.callTool("list_gtm_snapshots", {})).text).snapshots[0].captured_at).toBe(NOW.toISOString());
    expect(await q.callTool("save_gtm_snapshot", november())).toMatchObject({ isError: true, text: expect.stringContaining("is in the way") });
  });

  it("hides an on-save row until a save is tried, then refuses that save", async () => {
    const there = { ...november(), id: "gtm_r", captured_at: "on-save", saved_by: "user_tessa" };
    const q = fake({ gtmSnapshots: [there], settings: { agentKey: true } });
    const listed = async () => JSON.parse((await q.callTool("list_gtm_snapshots", {})).text).snapshots;
    expect(await listed()).toEqual([]);
    expect(await q.callTool("save_gtm_snapshot", november())).toMatchObject({ isError: true, text: expect.stringContaining("an agent key cannot replace it") });
    expect(await listed()).toMatchObject([{ id: "gtm_r", captured_at: NOW.toISOString() }]);
  });

  it("saves a percentage under 1 with a warning", async () => {
    const people = { status: "missing", reason: "No tool" };
    const product = { activeDevelopers: people, newDevelopers: people, usagePerDeveloper: people, developersInProduction: people, retention: { status: "found", value: 0.712, source: "PostHog" } };
    const saved = JSON.parse((await fake().callTool("save_gtm_snapshot", november({ sections: { product } }))).text);
    expect(saved.warnings).toEqual([expect.stringContaining("save again with 71.2")]);
  });

  const gone = { status: "missing", reason: "No tool" };
  const marketing = (over: Row = {}): Row => ({ websiteVisitors: gone, searchClicks: gone, aiVisibility: gone, contentFirstValue: gone, signups: { status: "found", value: 10, source: "PostHog" }, ...over });
  const signups = (value: number, ...parts: [string, number][]): Row => ({ status: "found", value, source: "PostHog", byChannel: parts.map(([channel, v]) => ({ channel, value: v })) });

  it("takes marketing, with signups by channel", async () => {
    const saved = JSON.parse((await fake().callTool("save_gtm_snapshot", november({ sections: { marketing: marketing({ signups: signups(10, ["Docs", 6], ["Search", 3]) }) } }))).text);
    expect(saved.sections_on).toEqual(["marketing"]);
    const warned = JSON.parse((await fake().callTool("save_gtm_snapshot", november({ sections: { marketing: marketing({ aiVisibility: { status: "found", value: 0.375, source: "Quiver" } }) } }))).text);
    expect(warned.warnings).toEqual([expect.stringContaining("save again with 37.5")]);
  });

  const sales = (over: Row = {}): Row => ({ accountsWithSignals: gone, pipeline: gone, winRate: gone, timeToClose: gone, ...over });
  const dollars = { status: "found", value: 10, currency: "USD", source: "Stripe", definition: "From the report" };

  it("takes sales, and the optional revenue numbers", async () => {
    const sections = { sales: sales({ pipeline: dollars, winRate: { status: "found", value: 0.3, source: "HubSpot" } }), revenue: { ...revenue(), churnedRevenue: dollars, acquisitionCost: gone } };
    const saved = JSON.parse((await fake().callTool("save_gtm_snapshot", november({ sections }))).text);
    expect(saved.sections_on).toEqual(["sales", "revenue"]);
    expect(saved.warnings).toEqual([expect.stringMatching(/^sales\.winRate\.value .*save again with 30/)]);
  });

  it("says who ran each run, a person when it isn't recorded", async () => {
    const run = (id: string, host?: string): Row => ({ id, job: "scorecard-snapshot", status: "done", started_at: NOW.toISOString(), lock_until: NOW.toISOString(), ...(host ? { host } : {}) });
    const listed = JSON.parse((await fake({ runs: [run("a", "scheduled"), run("b")] }).callTool("list_runs", { job: "scorecard-snapshot" })).text) as Row;
    const runs = (Array.isArray(listed) ? listed : listed["runs"]) as Row[];
    expect(Object.fromEntries(runs.map((r) => [r["id"], r["host"]]))).toEqual({ a: "scheduled", b: "claude-app" });
  });

  it.each([
    ["channels that add up to more than the signups", november({ sections: { marketing: marketing({ signups: signups(10, ["Docs", 6], ["Search", 5]) }) } })],
    ["a channel listed twice", november({ sections: { marketing: marketing({ signups: signups(10, ["Docs", 1], ["docs", 1]) }) } })],
    ["marketing without all its numbers", november({ sections: { marketing: { signups: signups(10) } } })],
    ["sales without all its numbers", november({ sections: { sales: { winRate: gone } } })],
    ["pipeline without a definition", november({ sections: { sales: sales({ pipeline: { ...dollars, definition: undefined } }) } })],
    ["churn below 0", november({ sections: { revenue: { ...revenue(), churnedRevenue: { ...dollars, value: -10 } } } })],
    ["new revenue without the total", november({ sections: { revenue: { newRevenue: dollars } } })],
    ["a value on a missing number", november({ sections: { revenue: { totalRevenue: { status: "missing", reason: "No tool", value: 0 } } } })],
    ["null for a number", november({ sections: { revenue: revenue({ value: null }) } })],
    ["revenue without a definition", november({ sections: { revenue: revenue({ definition: undefined }) } })],
    ["a missing target without a currency", november({ sections: { revenue: { totalRevenue: { status: "missing", reason: "No tool", target: 5 } } } })],
    ["an email address", november({ sections: { revenue: revenue({ definition: "Ask dana@northpeak.example" }) } })],
    ["an encoded email address", november({ sections: { revenue: revenue({ definition: "Ask dana%40northpeak.example" }) } })],
    ["a section without all its numbers", november({ sections: { product: {} } })],
    ["no section", november({ sections: {} })],
    ["a month of 32 days", november({ period_end: "2026-12-02" })],
    ["an unknown field", november({ capturedAt: "2026-12-01T00:00:00Z" })],
    ["a run that is not open", november({ run_id: "run_x" })],
  ])("refuses %s and writes nothing", async (_what, args) => {
    const q = fake();
    expect((await q.callTool("save_gtm_snapshot", args)).isError).toBe(true);
    expect(q.writes).toEqual([]);
  });
});

describe("scorecard-snapshot", () => {
  it("ships example snapshots that save", () => {
    const blocks = [...jsonBlocks("method.md"), ...jsonBlocks("example-tidegate.md")];
    expect(blocks).toHaveLength(2);
    for (const b of blocks) expect(gtmSnapshotSchema.safeParse(b).error?.issues ?? []).toEqual([]);
  });

  it("has fixtures Quiver could hold, and cases that can call the tools", async () => {
    const skill = await loadSkill("scorecard-snapshot", repo);
    for (const c of loadEvalCases(dir)) {
      const data = loadOverlay(join(repo.skills, ".."), "scorecard-snapshot", c.id, NOW)!.data as Partial<Workspace>;
      for (const { id: _id, saved_by: _by, run_id: _run, schema_version: _v, ...saved } of (data.gtmSnapshots ?? []) as Row[]) {
        const row = ["now", "on-save"].includes(saved["captured_at"]) ? { ...saved, captured_at: NOW.toISOString() } : saved;
        expect(gtmSnapshotSchema.safeParse(row).error?.issues ?? []).toEqual([]);
      }
      const names = (await evalRegistry(skill, await fake().connect(), c, repo)).names();
      expect(names).toEqual(expect.arrayContaining(["get_gtm_snapshot", "list_gtm_snapshots", "save_gtm_snapshot"]));
    }
  });
});

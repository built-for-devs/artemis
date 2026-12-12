import { describe, expect, it } from "vitest";
import { requiredSections, missingSections, catalogSkills } from "../src/eval/deliverable-shape.ts";
import { FakeQuiver, loadFixtureWorkspace } from "../src/eval/fake-quiver.ts";
import { checkRubricBody } from "../src/eval/rubric-body.ts";
import { routeScore } from "../src/eval/skill-save.ts";
import { FIXTURE_WORKSPACE } from "./helpers.ts";

const fake = (settings = {}) => {
  const ws = loadFixtureWorkspace(FIXTURE_WORKSPACE);
  return new FakeQuiver({ ...ws, decisions: [], settings: { ...ws.settings, ...settings } }, { now: () => new Date("2026-11-27T09:00:00Z") });
};
async function call(f: FakeQuiver, tool: string, args: Record<string, unknown>): Promise<any> {
  const res = await f.callTool(tool, args);
  if (res.isError) return { refused: res.text };
  return JSON.parse(res.text);
}
const templateOf = (skill: string, type: string) => catalogSkills().find((s) => s.name === skill)!.templates.get(type)!;
const complete = (skill: string, type: string) => requiredSections(templateOf(skill, type)).map((s) => `## ${s}\n\nText.`).join("\n\n");
const draft = (extra = {}) => ({ title: "Review", type: "other", content: complete("context-health", "context-health-report"), skill_used: "artemis:context-health", ...extra });
const guide = { "0": "a", "2": "b", "4": "c", "5": "d" };
const rubric = { output_type: "sdk-reference", dimensions: [{ name: "Accuracy", what: "Right", guide }], high: 8, low: 5, shape_prompt: "Say what is missing." };
const fenced = (body: string) => `\`\`\`json\n${body}\n\`\`\``;

describe("ids of new rows", () => {
  it("never reuses an id the workspace already has", async () => {
    const ws = loadFixtureWorkspace(FIXTURE_WORKSPACE);
    const seeded = [1, 2, 3].map((n) => ({ id: `cnt_${n}`, title: `Seeded ${n}`, body: `Body ${n}`, status: "draft" }));
    const f = new FakeQuiver({ ...ws, decisions: [], content: seeded } as unknown as ConstructorParameters<typeof FakeQuiver>[0]);
    const saved = [await call(f, "save_content", { title: "New A", body: "a" }), await call(f, "save_content", { title: "New B", body: "b" })];
    const ids = saved.map((r) => String(r.id));
    expect(ids.every((id) => /^cnt_\d+$/.test(id))).toBe(true);
    expect(new Set([...ids, "cnt_1", "cnt_2", "cnt_3"]).size).toBe(5);
    expect((f.ws.content as { id: string; title: string }[]).filter((r) => r.id === "cnt_1").map((r) => r.title)).toEqual(["Seeded 1"]);
  });
});

describe("ids of new nested rows", () => {
  it("never reuses a seeded comment's id", async () => {
    const ws = loadFixtureWorkspace(FIXTURE_WORKSPACE);
    const decision = { id: "dec_x", type: "yes_no", question: "Ok?", status: "pending", comments: [{ id: "cmt_1", body: "Seeded" }] };
    const f = new FakeQuiver({ ...ws, decisions: [decision] } as unknown as ConstructorParameters<typeof FakeQuiver>[0]);
    await call(f, "comment_decision", { id: "dec_x", body: "New" });
    const ids = ((await call(f, "get_decision", { id: "dec_x" })).comments as { id: string }[]).map((c) => c.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe("save_artifact as Quiver Hosted does it", () => {
  it("lists output_type, audience, score and score_notes", () => {
    const tool = fake().listTools().find((t) => t.name === "save_artifact")!;
    expect(Object.keys(tool.inputSchema["properties"] as object)).toEqual(expect.arrayContaining(["run_id", "output_type", "audience", "score", "score_notes"]));
  });

  it("refuses an output type nothing declares and names the closest", async () => {
    const res = JSON.parse((await call(fake(), "save_artifact", draft({ output_type: "context-health-reprot" }))).refused);
    expect(res).toMatchObject({ error: "unknown_output_type", output_type: "context-health-reprot" });
    expect(res.closest[0]).toBe("context-health-report");
    expect((await call(fake(), "save_artifact", draft({ output_type: "none" }))).status).toBe("draft");
  });

  it("refuses a deliverable without its template's sections", async () => {
    const res = JSON.parse((await call(fake(), "save_artifact", draft({ content: "# Report\n\nAll good." }))).refused);
    expect(res.error).toBe("missing_sections");
    expect(res.missing.length).toBeGreaterThan(0);
    expect((await call(fake(), "save_artifact", { title: "Note", type: "other", content: "No skill, no template." })).id).toBeTruthy();
  });

  it("refuses a score over its max and a run that is not open", async () => {
    expect((await call(fake(), "save_artifact", draft({ score: { value: 41, max: 40 } }))).refused).toMatch(/value is at most max/);
    expect((await call(fake(), "save_artifact", draft({ run_id: "run_nope" }))).refused).toMatch(/No run 'run_nope'/);
  });

  it("routes a score by the rubric's lines and raises Quiver's own decision", async () => {
    const f = fake();
    const save = (title: string, value: number) => call(f, "save_artifact", draft({ title, score: { value, max: 100 }, score_notes: "Thin evidence." }));
    const high = await save("High", 99);
    expect(high).toMatchObject({ status: "review", score_route: { outcome: "above_high", decision_id: null } });
    const { high: highLine, low: lowLine } = high.score_route;
    expect(await save("At high", 10 * highLine)).toMatchObject({ status: "review", score_route: { outcome: "above_high", decision_id: null } });
    const mid = await save("Mid", 10 * highLine - 0.4);
    expect(mid.score_route.score).toBe(highLine);
    expect(mid).toMatchObject({ status: "review", score_route: { outcome: "between" } });
    expect(await save("At low", 10 * lowLine)).toMatchObject({ status: "review", score_route: { outcome: "between" } });
    const low = await save("Low", 10);
    expect(low).toMatchObject({ status: "draft", score: { rubric_output_type: "context-health-report" }, score_route: { outcome: "below_low" } });
    expect(f.decisions.map((d) => [d["question"], d["action"]])).toEqual([
      [expect.stringMatching(/^Ship "Mid" as it is\?/), undefined],
      [expect.stringMatching(/^Ship "At low" as it is\?/), undefined],
      [expect.stringMatching(/^Redraft "Low"\?/), { skill: "context-health", params: { step: "redraft", artifact_id: low.id } }],
    ]);
  });

  it("returns a retried save instead of saving twice", async () => {
    const f = fake();
    const first = await call(f, "save_artifact", draft());
    expect(await call(f, "save_artifact", draft())).toMatchObject({ id: first.id, _duplicate: true });
  });
});

describe("update_artifact as Quiver Hosted does it", () => {
  it("closes the earlier score decision when a rescore clears the line", async () => {
    const f = fake();
    const low = await call(f, "save_artifact", draft({ score: { value: 10, max: 100 } }));
    const score = { value: 99, max: 100, rubric_output_type: "context-health-report" };
    const next = await call(f, "update_artifact", { artifact_id: low.id, content: `${low.content}\n\nMore.`, score });
    expect(next).toMatchObject({ status: "review", version: 2, score_route: { outcome: "above_high", decision_id: null, superseded_decision_ids: [low.score_route.decision_id] } });
    expect(f.decisions[0]!.status).toBe("done");
  });

  it("refuses dropping a required section, an unknown scored type, and review without a score", async () => {
    const f = fake();
    const saved = await call(f, "save_artifact", draft());
    expect((await call(f, "update_artifact", { artifact_id: saved.id, content: "gone" })).refused).toMatch(/This update removes/);
    expect((await call(f, "update_artifact", { artifact_id: saved.id, score: { value: 1, max: 2, rubric_output_type: "nope" } })).refused).toMatch(/score\.rubric_output_type/);
    expect((await call(f, "update_artifact_status", { artifact_id: saved.id, status: "review" })).refused).toMatch(/has no rubric score/);
  });
});

describe("rubrics as Quiver Hosted stores them", () => {
  it("reads one json fence around the body, and refuses a body with text around the fence", () => {
    expect(checkRubricBody(fenced(JSON.stringify(rubric)))).toMatchObject({ ok: true, rubric: { audience: null, dimensions: [{ scored: "Right", maps_to: null }] } });
    expect(checkRubricBody(`# Rubric\n${fenced(JSON.stringify(rubric))}`).ok).toBe(false);
  });

  it("lists every problem at once", () => {
    const res = checkRubricBody(JSON.stringify({ output_type: "SDK Reference", dimensions: [{ name: "A", guide: "0 none" }], high: 5, low: 8, sure_no: "x" }));
    expect(res.ok ? [] : res.errors).toEqual(expect.arrayContaining([expect.stringMatching(/^output_type is a slug/), "dimensions[0].scored is required text.", "dimensions[0].guide.0 is required text.", "low is below high.", "sure_no is a list of text.", "shape_prompt is required text."]));
  });

  it('keeps "any" as an audience of that name, so it is not the rubric for everyone', async () => {
    const f = fake();
    await call(f, "save_artifact", { title: "Rubric: sdk-reference", type: "rubric", content: JSON.stringify({ ...rubric, audience: "any" }) });
    expect((await call(f, "get_rubric", { output_type: "sdk-reference" })).match).toBe("other_audience");
    expect((await call(f, "get_rubric", { output_type: "sdk-reference", audience: "any" })).match).toBe("audience");
  });

  it("updates a rubric in place and refuses a broken body or the agent key", async () => {
    const f = fake();
    const saved = await call(f, "save_artifact", { title: "Rubric: sdk-reference", type: "rubric", content: JSON.stringify(rubric) });
    expect((await call(f, "update_artifact", { artifact_id: saved.id, content: "{}" })).refused).toMatch(/^Not a valid rubric: /);
    await call(f, "update_artifact", { artifact_id: saved.id, content: JSON.stringify({ ...rubric, high: 9 }) });
    expect(await call(f, "get_rubric", { output_type: "sdk-reference" })).toMatchObject({ artifact_id: saved.id, high: 9 });
    expect((await call(fake({ agentKey: true }), "save_artifact", { title: "R", type: "rubric", content: JSON.stringify(rubric) })).refused).toMatch(/agent key cannot change a rubric/);
  });
});

describe("run_finished", () => {
  it("takes an object finding and refuses a string", async () => {
    const f = fake();
    const { run_id } = await call(f, "run_started", { job: "x", timeout_sec: 60 });
    expect((await call(f, "run_finished", { run_id, status: "done", summary: "Saved one report." })).refused).toMatch(/summary/);
    expect((await call(f, "run_finished", { run_id, status: "done", summary: { line: "x".repeat(2001) } })).refused).toMatch(/line/);
    const summary = { headline: "One report saved", line: "Assumed: the week is Monday to Sunday.", assumptions: ["the week is Monday to Sunday"] };
    expect(await call(f, "run_finished", { run_id, status: "done", summary })).toMatchObject({ status: "done", summary });
  });
});

describe("deliverable sections", () => {
  it("leaves out optional sections and takes either side of a mode pair", () => {
    const section = (title: string, purpose = "Say it.") => `## ${title}\n\n- **Purpose:** ${purpose}\n`;
    const template = ["# T", section("Title block"), section("1. Findings"), section("Notes (optional)"), section("Extra", "Only when there is one."), section("Ask (investor mode) or Offer (partner mode)"), "## Writing notes\n\nNot a section."].join("\n");
    expect(requiredSections(template)).toEqual(["1. Findings", "Ask (investor mode) or Offer (partner mode)"]);
    expect(missingSections(template, "# X\n### Findings by engine\n## Offer")).toEqual([]);
  });
});

describe("modes that fill part of a template", () => {
  // The numbers of the sections each partial run writes, from its template's preamble and its skill's mode rules.
  const partial: [string, string, number[]][] = [
    ["jtbd-workshop", "jtbd-workshop", [1, 2, 3, 4, 5]],
    ["developer-survey", "developer-survey", [1, 2, 3, 4, 5, 6]],
    ["developer-evaluation", "developer-evaluation", [1, 2, 3, 4, 5, 6]],
    ["dogfooding", "dogfooding-report", [1, 2, 3]],
    ["experiments", "experiment-record", [1, 2, 3, 4, 5]],
    ["office-hours", "office-hours-plan", [1, 2, 3, 4, 5, 8]],
    ["copy-editing", "copy-edit", [1, 3]],
    ["watch-video", "video-summary", [1, 2, 9]],
    ["reverse-engineer-marketing", "growth-teardown", [1, 2, 3, 6, 8, 9]],
  ];

  it.each(partial)("%s saves with only the sections its partial mode writes, and needs each of them", (skill, type, numbers) => {
    const template = templateOf(skill, type);
    const titles = [...template.matchAll(/^## ((\d+)\. .+)$/gm)].filter((m) => numbers.includes(Number(m[2]))).map((m) => m[1]!);
    expect(titles).toHaveLength(numbers.length);
    const always = requiredSections(template);
    const content = [...titles, ...always.filter((s) => s === "Open decisions")].map((s) => `## ${s}\n\nText.`).join("\n\n");
    expect(missingSections(template, content)).toEqual([]);
    expect(missingSections(template, "# Title")).toEqual(always);
    expect(always.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps every section of the product marketing context, which an update marks as unchanged", () => {
    expect(requiredSections(templateOf("product-marketing", "product-marketing-context"))).toHaveLength(10);
  });
});

describe("the score against the high line", () => {
  it("absorbs float error and nothing more", () => {
    const ctx = { ws: { rubrics: [] } } as never;
    const skill = { ...catalogSkills()[0]!, lines: new Map([["t", { high: 58, low: 20 }]]) } as never;
    const route = (value: number, max: number) => routeScore(ctx, { skill, outputType: "t" }, { value, max })!.outcome;
    expect(route(29, 50)).toBe("above_high");
    expect(route(57.96, 100)).toBe("between");
  });
});

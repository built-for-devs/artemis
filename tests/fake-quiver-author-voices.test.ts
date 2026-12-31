// Author voices in the fake Quiver: a short list in get_context, one full voice from
// get_author_voice, author_voice on content, and an older Quiver that has none of it.
import { describe, expect, it } from "vitest";
import { FakeQuiver, loadFixtureWorkspace, mergeOverlay } from "../src/eval/fake-quiver.ts";
import { buildRegistry, type RegistryOptions } from "../src/runner/tools.ts";
import { loadSkill } from "../src/skills/loader.ts";
import { FIXTURE_WORKSPACE, PLUGIN } from "./helpers.ts";

type Row = Record<string, unknown>;

const MARIT = {
  name: "Marit Solheim",
  role: "Staff engineer",
  identity: "The colleague who already broke it. Dry and exact.",
  signaturePhrases: ["Check it yourself: before a command the reader can run"],
  sentencePatterns: ["Opens on a symptom"],
  wordsToUse: ["measured"],
  wordsToAvoid: ["simply"],
  bannedPhrases: ["Let's dive in"],
};
const TOMAS = { ...MARIT, name: "Tomas Reyl", role: undefined };

function fake(authorVoices: unknown, settings: Row = {}): FakeQuiver {
  const base = loadFixtureWorkspace(FIXTURE_WORKSPACE);
  return new FakeQuiver(mergeOverlay(base, { context: { authorVoices }, settings }), { now: () => new Date("2026-11-27T09:00:00Z") });
}

async function call(f: FakeQuiver, tool: string, args: Row = {}) {
  const res = await f.callTool(tool, args);
  return { ...res, json: () => JSON.parse(res.text) as any };
}

const schemaOf = (f: FakeQuiver, tool: string): Row => f.listTools().find((t) => t.name === tool)!.inputSchema["properties"] as Row;

/** The tool names an eval run on the model gateway offers the model. */
async function gatewayTools(f: FakeQuiver): Promise<string[]> {
  const quiver = { listTools: async () => f.listTools(), call: async () => ({ text: "", isError: false }) } as unknown as RegistryOptions["quiver"];
  return (await buildRegistry({ quiver, scopes: ["quiver.read"], skill: await loadSkill("demo-post", PLUGIN), plugin: PLUGIN })).names();
}

describe("author voices in the fake Quiver", () => {
  it("offers get_author_voice to a gateway eval run, and not on an older Quiver", async () => {
    expect(await gatewayTools(fake({}))).toContain("get_author_voice");
    expect(await gatewayTools(fake({}, { withoutAuthorVoices: true }))).not.toContain("get_author_voice");
  });

  const voices = { "marit-solheim": MARIT, "tomas-reyl": TOMAS };
  const short = [{ slug: "marit-solheim", name: "Marit Solheim", role: "Staff engineer" }, { slug: "tomas-reyl", name: "Tomas Reyl", role: null }];

  it("returns only the short list from get_context, and the same list from get_author_voice with no slug", async () => {
    const f = fake(voices);
    expect((await call(f, "get_context")).json().authorVoices).toEqual(short);
    expect((await call(f, "get_author_voice")).json()).toEqual(short);
    expect(f.listTools().find((t) => t.name === "get_context")!.description).toContain("get_author_voice");
  });

  it("returns one full voice by slug, ignoring case, and names the known slugs for an unknown one", async () => {
    const f = fake(voices);
    expect((await call(f, "get_author_voice", { slug: "Marit-Solheim" })).json()).toEqual({ slug: "marit-solheim", ...MARIT });
    const missing = await call(f, "get_author_voice", { slug: "nobody" });
    expect(missing.isError).toBe(true);
    expect(missing.text).toMatch(/No author voice 'nobody'\. Known: marit-solheim, tomas-reyl/);
  });

  it("reads voices stored as a list, the way audiences are stored", async () => {
    const f = fake([{ slug: "marit-solheim", ...MARIT }]);
    expect((await call(f, "get_author_voice", { slug: "marit-solheim" })).json().name).toBe("Marit Solheim");
  });

  it("returns an empty list when the workspace has no voices", async () => {
    const f = new FakeQuiver(loadFixtureWorkspace(FIXTURE_WORKSPACE));
    expect((await call(f, "get_context")).json().authorVoices).toEqual([]);
    expect((await call(f, "get_author_voice")).json()).toEqual([]);
    expect((await call(f, "get_author_voice", { slug: "x" })).text).toMatch(/Known: none;/);
  });

  it("takes a proposal for the authorVoices field", async () => {
    const res = await call(fake(voices), "propose_context_update", { proposals: [{ field: "authorVoices", op: "add", items: [{ slug: "ida-berg", ...MARIT, name: "Ida Berg" }], rationale: "Three posts she wrote" }] });
    expect(res.isError).toBe(false);
    expect(res.text).toContain("authorVoices (add)");
  });

  it("saves, updates and returns author_voice beside author", async () => {
    const f = fake(voices);
    const saved = (await call(f, "save_content", { title: "Retry budgets", body: "x", author: "Marit Solheim", author_voice: "marit-solheim" })).json();
    expect(saved).toMatchObject({ author: "Marit Solheim", authorVoice: "marit-solheim" });
    await call(f, "update_content", { content_id: saved.id, author: "Tomas Reyl", author_voice: "tomas-reyl" });
    expect((await call(f, "get_content", { content_id: saved.id })).json()).toMatchObject({ author: "Tomas Reyl", authorVoice: "tomas-reyl" });
    const cleared = await call(f, "update_content", { content_id: saved.id, author: "Ida Berg", author_voice: "" });
    expect(cleared.json().authorVoice).toBeNull();
    expect((await call(f, "save_content", { title: "No voice", body: "x", author_voice: "" })).json().authorVoice).toBeNull();
    expect((await call(f, "get_content", { content_id: saved.id })).json()).toMatchObject({ author: "Ida Berg", authorVoice: null });
    expect((await call(f, "get_content", { content_id: "cnt_1" })).json().authorVoice).toBeNull();
  });

  it("has no field, tool or parameter for them in an older Quiver", async () => {
    const f = fake(voices, { withoutAuthorVoices: true });
    expect((await call(f, "get_context")).json()).not.toHaveProperty("authorVoices");
    expect(f.listTools().map((t) => t.name)).not.toContain("get_author_voice");
    expect(f.listTools().find((t) => t.name === "get_context")!.description).not.toContain("get_author_voice");
    expect(schemaOf(f, "save_content")).not.toHaveProperty("author_voice");
    expect(schemaOf(f, "update_content")).not.toHaveProperty("author_voice");
    expect(schemaOf(fake(voices), "save_content")).toHaveProperty("author_voice");
    f.ws.content.push({ id: "cnt_stored", title: "Stored", authorVoice: "marit-solheim" });
    expect((await call(f, "get_content", { content_id: "cnt_stored" })).json()).not.toHaveProperty("authorVoice");
    const saved = (await call(f, "save_content", { title: "Old", body: "x", author_voice: "marit-solheim" })).json();
    expect(saved).not.toHaveProperty("authorVoice");
    expect((await call(f, "get_content", { content_id: saved.id })).json()).not.toHaveProperty("authorVoice");
    expect((await call(f, "propose_context_update", { proposals: [{ field: "authorVoices", op: "add", items: [], rationale: "r" }] })).text).toMatch(/Invalid context field\(s\): authorVoices/);
  });
});

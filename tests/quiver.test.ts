import { describe, expect, it } from "vitest";
import { AuthError, ForbiddenToolError, QuiverToolError, QuiverUnreachableError } from "../src/errors.ts";
import { cadenceOf, QuiverClient, unwrapList } from "../src/quiver/client.ts";
import { CODE_ONLY_TOOLS, FORBIDDEN_TOOLS, QUIVER_SCOPES, quiverToolsForScopes } from "../src/quiver/tools.ts";
import { EvalCaseSchema, evalRegistry, evalScopes, loadEvalCases } from "../src/eval/index.ts";
import { buildRegistry } from "../src/runner/tools.ts";
import { loadSkill, parseContract, resolvePluginPaths } from "../src/skills/loader.ts";
import { fakeQuiver, makeConfig, PLUGIN } from "./helpers.ts";

describe("the agent proposes context but never applies it", () => {
  it("the client never lists apply_context_update, action_proposal or restore_context_version", async () => {
    const { client } = await fakeQuiver();
    const server = await client.serverToolNames();
    for (const t of FORBIDDEN_TOOLS) expect(server).toContain(t);
    const listed = (await client.listTools()).map((t) => t.name);
    for (const t of [...FORBIDDEN_TOOLS, "answer_decision"]) expect(listed).not.toContain(t);
  });

  it("the client refuses to call them", async () => {
    const { client, fake } = await fakeQuiver();
    for (const t of [...FORBIDDEN_TOOLS, "answer_decision"]) await expect(client.call(t, {})).rejects.toBeInstanceOf(ForbiddenToolError);
    expect(fake.writes.filter((w) => FORBIDDEN_TOOLS.includes(w.tool))).toHaveLength(0);
  });

  it("no job scope maps to them, and the model's tool list never contains them", async () => {
    const every = quiverToolsForScopes(Object.keys(QUIVER_SCOPES));
    for (const t of [...FORBIDDEN_TOOLS, ...CODE_ONLY_TOOLS]) expect(every).not.toContain(t);
    const { client } = await fakeQuiver();
    const skill = await loadSkill("demo-post", PLUGIN);
    const reg = await buildRegistry({ scopes: Object.keys(QUIVER_SCOPES), quiver: client, skill, plugin: PLUGIN });
    const names = reg.names();
    expect(names).toContain("get_context");
    expect(names).toContain("finish");
    for (const t of [...FORBIDDEN_TOOLS, "answer_decision", "create_decision", "complete_decision", "run_started"]) expect(names).not.toContain(t);
  });

  it("propose_context_update reaches the model only through quiver.propose, as in the agent", async () => {
    expect(FORBIDDEN_TOOLS).toEqual(expect.arrayContaining(["apply_context_update", "action_proposal", "restore_context_version"]));
    expect(FORBIDDEN_TOOLS).not.toContain("propose_context_update");
    expect(quiverToolsForScopes(["quiver.propose"])).toEqual(["propose_context_update"]);
    expect(quiverToolsForScopes(["quiver.read"])).not.toContain("propose_context_update");
    expect(quiverToolsForScopes(["quiver.read"])).toContain("get_author_voice");
    const { client } = await fakeQuiver();
    expect((await client.listTools()).map((t) => t.name)).toContain("propose_context_update");
    const skill = await loadSkill("demo-post", PLUGIN);
    const without = await buildRegistry({ scopes: ["quiver.read"], quiver: client, skill, plugin: PLUGIN });
    expect(without.names()).not.toContain("propose_context_update");
    const withPropose = await buildRegistry({ scopes: ["quiver.read", "quiver.propose"], quiver: client, skill, plugin: PLUGIN });
    expect(withPropose.names()).toContain("propose_context_update");
    expect(withPropose.names()).not.toContain("apply_context_update");
  });
});

describe("eval scopes: quiver.propose only for skills that opt in", () => {
  // EVAL_SCOPES on main before quiver.propose existed. A skill without the opt-in must see exactly these tools.
  const MAIN_EVAL_SCOPES = ["quiver.read", "quiver.saveArtifact", "quiver.saveContent", "quiver.research", "quiver.tasks", "quiver.logPerformance", "quiver.metrics", "quiver.memory"];
  const repo = resolvePluginPaths(undefined);

  async function evalToolNames(name: string): Promise<string[]> {
    const { client } = await fakeQuiver();
    const skill = await loadSkill(name, repo);
    return (await buildRegistry({ scopes: evalScopes(skill), quiver: client, skill, plugin: repo })).names();
  }

  it("a skill without artemis-quiver-tools gets exactly main's eval tool names", async () => {
    const skill = await loadSkill("brief", repo);
    expect(skill.contract.quiverTools).toBeUndefined();
    expect(evalScopes(skill)).toEqual(MAIN_EVAL_SCOPES);
    const { client } = await fakeQuiver();
    const main = (await buildRegistry({ scopes: MAIN_EVAL_SCOPES, quiver: client, skill, plugin: repo })).names();
    const names = await evalToolNames("brief");
    expect(names).toEqual(main);
    expect(names).not.toContain("propose_context_update");
  });

  it("every other skill in the catalog keeps main's eval scopes", async () => {
    const { readdirSync, existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    const names = readdirSync(repo.skills).filter((n) => !n.startsWith("_") && existsSync(join(repo.skills, n, "SKILL.md")));
    const optedIn: string[] = [];
    const snapshots: string[] = [];
    for (const name of names) {
      const scopes = evalScopes(await loadSkill(name, repo));
      if (scopes.includes("quiver.propose")) optedIn.push(name);
      else if (scopes.includes("quiver.snapshots")) snapshots.push(name);
      else expect(scopes).toEqual(MAIN_EVAL_SCOPES);
    }
    expect(optedIn.sort()).toEqual(["context-proposal", "product-sync"]);
    expect(snapshots).toEqual(["scorecard-snapshot"]);
  });

  it("product-sync and context-proposal opt in and get propose_context_update, never apply", async () => {
    for (const name of ["product-sync", "context-proposal"]) {
      const skill = await loadSkill(name, repo);
      expect(skill.contract.quiverTools).toContain("propose_context_update");
      expect(evalScopes(skill)).toEqual([...MAIN_EVAL_SCOPES, "quiver.propose"]);
      const names = await evalToolNames(name);
      expect(names).toContain("propose_context_update");
      for (const t of FORBIDDEN_TOOLS) expect(names).not.toContain(t);
    }
  });
});

describe("Quiver client", () => {
  it("maps auth text, tool errors and network failures", async () => {
    const { client, fake } = await fakeQuiver();
    fake.failures.set("get_context", "auth");
    await expect(client.getContext()).rejects.toBeInstanceOf(AuthError);
    fake.failures.set("list_competitors", "something broke");
    await expect(client.call("list_competitors")).rejects.toBeInstanceOf(QuiverToolError);
    fake.failures.set("spend", "down");
    await expect(client.spend("today")).rejects.toBeInstanceOf(QuiverUnreachableError);
    expect(QuiverClient.mapError(Object.assign(new Error("x"), { code: 401 }))).toBeInstanceOf(AuthError);
    expect(QuiverClient.mapError(Object.assign(new Error("Server error"), { code: 503 }))).toBeInstanceOf(QuiverUnreachableError);
    expect(QuiverClient.mapError(new Error("plain"))).not.toBeInstanceOf(AuthError);
  });

  it("sends the job's cadence to run_started and applies Quiver's already-ran-today refusal", async () => {
    const { client, fake } = await fakeQuiver();
    const first = await client.runStarted("weekly-job", 60, false, "weekly");
    expect(first.status).toBe("started");
    if (first.status !== "started") throw new Error("not started");
    fake.tools["run_finished"]!.handler({ run_id: first.runId, status: "done", cost: 0 });
    expect(await client.runStarted("weekly-job", 60, false, "weekly")).toEqual({ status: "refused", reason: "already_ran_today", expiredRunIds: [] });
    expect((await client.runStarted("weekly-job", 60, true, "weekly")).status).toBe("started");
    expect((await client.runStarted("weekly-job-other", 60, false, "other")).status).toBe("started");
  });

  it("starts runs as the runner, because Quiver locks only those", async () => {
    const { client, fake } = await fakeQuiver();
    expect((await client.runStarted("locked-job", 60, false)).status).toBe("started");
    expect(fake.runs.find((r) => r.job === "locked-job")?.host).toBe("runner");
    expect(await client.runStarted("locked-job", 60, false)).toEqual({ status: "refused", reason: "locked", expiredRunIds: [] });
  });

  it("maps a job schedule to its cadence", () => {
    expect(cadenceOf("daily 07:30")).toBe("daily");
    expect(cadenceOf("weekly 1 09:45")).toBe("weekly");
    expect(cadenceOf("every 30m")).toBe("other");
    expect(cadenceOf(undefined)).toBe("other");
  });

  it("reads typed results", async () => {
    const { client, fake } = await fakeQuiver();
    expect((await client.getContext())["productCategory"]).toBe("Webhook infrastructure");
    expect(await client.getRubric("missing-type")).toBeNull();
    expect(await client.getRubric("content-strategy")).toBeTruthy();
    const started = await client.runStarted("j", 60, false);
    expect(started.status).toBe("started");
    fake.paused.set("p", "auth treg");
    expect(await client.runStarted("p", 60, false)).toEqual({ status: "refused", reason: "paused", expiredRunIds: [] });
    await client.markSeen("s", []);
    await client.markSeen("s", ["a"]);
    expect(await client.lastSeen("s", ["a", "b"])).toEqual({ lastKey: "a", seen: ["a"] });
    expect(await client.spend("today")).toBe(0);
    await client.pauseJob("j", "auth x");
    expect(await client.listJobs()).toEqual(expect.arrayContaining([{ job: "j", paused: true, paused_reason: "auth x" }]));
    await client.resumeJob("j");
    expect(fake.paused.has("j")).toBe(false);
    expect((await client.listRuns({ job: "j" })).length).toBe(1);
    fake.metrics.push({ metric: "m", value: 2, captured_at: "2026-11-02" }, { metric: "m", value: "1", captured_at: "2026-11-01" });
    expect(await client.getMetrics({ metric: "m" })).toEqual([
      { value: 1, captured_at: "2026-11-01" },
      { value: 2, captured_at: "2026-11-02" },
    ]);
    await client.close();
  });

  it("unwraps list shapes", () => {
    expect(unwrapList([1], "x")).toEqual([1]);
    expect(unwrapList({ x: [2] }, "x")).toEqual([2]);
    expect(unwrapList({ items: [3] }, "x")).toEqual([3]);
    expect(unwrapList(null, "x")).toEqual([]);
  });

  it("treats a refusal error as refused", async () => {
    const { client, fake } = await fakeQuiver();
    fake.failures.set("run_started", "refused: already running");
    expect((await client.runStarted("j", 60, false)).status).toBe("refused");
  });
});

describe("create_decision arguments", () => {
  it("sends skill and { key, label } options the way Quiver Hosted takes them", async () => {
    const { client, fake } = await fakeQuiver();
    await client.createDecision({ type: "pick_one", question: "Which?", options: ["Delivery you can see", "The webhook layer"], idempotency_key: "k1", created_by: "artemis:positioning-memo" });
    const sent = fake.decisions[0];
    expect(sent?.["skill"]).toBe("artemis:positioning-memo");
    expect(sent?.["options"]).toEqual([
      { key: "delivery-you-can-see", label: "Delivery you can see" },
      { key: "the-webhook-layer", label: "The webhook layer" },
    ]);
  });
});

describe("artemis-quiver-tools opt-in parsing", () => {
  const MAIN_EVAL_SCOPES = ["quiver.read", "quiver.saveArtifact", "quiver.saveContent", "quiver.research", "quiver.tasks", "quiver.logPerformance", "quiver.metrics", "quiver.memory"];
  const scopesFor = (value: unknown) => evalScopes({ contract: parseContract({ "artemis-quiver-tools": value }) });

  it("opts in on an exact name, whitespace around items ignored", () => {
    expect(parseContract({ "artemis-quiver-tools": "  get_context ,propose_context_update  " }).quiverTools).toEqual(["get_context", "propose_context_update"]);
    expect(scopesFor("  get_context ,propose_context_update  ")).toEqual([...MAIN_EVAL_SCOPES, "quiver.propose"]);
  });

  it("does not opt in on none, an empty string or a missing key", () => {
    expect(parseContract({ "artemis-quiver-tools": "none" }).quiverTools).toEqual([]);
    expect(scopesFor("none")).toEqual(MAIN_EVAL_SCOPES);
    expect(scopesFor("")).toEqual(MAIN_EVAL_SCOPES);
    expect(parseContract({}).quiverTools).toBeUndefined();
    expect(evalScopes({ contract: parseContract({}) })).toEqual(MAIN_EVAL_SCOPES);
  });

  it("ignores a YAML list, as Quiver does (metadata values are strings)", () => {
    expect(parseContract({ "artemis-quiver-tools": ["get_context", "propose_context_update"] }).quiverTools).toBeUndefined();
    expect(scopesFor(["get_context", "propose_context_update"])).toEqual(MAIN_EVAL_SCOPES);
  });

  it("matches tool names exactly, as the agent does: mixed case and annotations do not opt in", () => {
    expect(scopesFor("get_context, Propose_Context_Update")).toEqual(MAIN_EVAL_SCOPES);
    expect(scopesFor("get_context, propose_context_update (optional)")).toEqual(MAIN_EVAL_SCOPES);
  });

  it("listing apply_context_update grants nothing beyond quiver.propose, and apply never reaches the model", async () => {
    const contract = parseContract({ "artemis-quiver-tools": "propose_context_update, apply_context_update, action_proposal" });
    expect(evalScopes({ contract })).toEqual([...MAIN_EVAL_SCOPES, "quiver.propose"]);
    expect(scopesFor("apply_context_update, action_proposal, restore_context_version")).toEqual(MAIN_EVAL_SCOPES);
    const { client } = await fakeQuiver();
    const skill = { ...(await loadSkill("demo-post", PLUGIN)), contract };
    const names = (await buildRegistry({ scopes: evalScopes(skill), quiver: client, skill, plugin: PLUGIN })).names();
    expect(names).toContain("propose_context_update");
    for (const t of FORBIDDEN_TOOLS) expect(names).not.toContain(t);
  });
});

describe("per-case remove_tools in gateway evals", () => {
  const repo = resolvePluginPaths(undefined);

  it("parses remove_tools only when a case declares it, so other cases parse as on main", () => {
    expect(EvalCaseSchema.parse({ id: 1, prompt: "p" })).toEqual({ id: 1, prompt: "p", expected_output: "", assertions: [], files: [] });
    expect(EvalCaseSchema.parse({ id: 5, prompt: "p", remove_tools: ["propose_context_update"] }).remove_tools).toEqual(["propose_context_update"]);
  });

  it("product-sync and context-proposal eval 5 run without propose_context_update; their other cases keep it", async () => {
    for (const name of ["product-sync", "context-proposal"]) {
      const skill = await loadSkill(name, repo);
      const cases = loadEvalCases(skill.dir);
      for (const c of cases) {
        const { client } = await fakeQuiver();
        const names = (await evalRegistry(skill, client, c, repo)).names();
        if (c.id === 5) expect(names).not.toContain("propose_context_update");
        else expect(names).toContain("propose_context_update");
        expect(names).toContain("get_context");
      }
    }
  });

  it("a case without remove_tools gets the same tools as buildRegistry with the skill's eval scopes", async () => {
    const skill = await loadSkill("brief", repo);
    for (const c of loadEvalCases(skill.dir)) {
      expect(c.remove_tools).toBeUndefined();
      const a = await fakeQuiver();
      const b = await fakeQuiver();
      const viaCase = (await evalRegistry(skill, a.client, c, repo)).names();
      const direct = (await buildRegistry({ scopes: evalScopes(skill), quiver: b.client, skill, plugin: repo })).names();
      expect(viaCase).toEqual(direct);
    }
  });
});

import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TreeChangedError } from "../src/errors.ts";
import type { CompletionRequest } from "../src/gateway/types.ts";
import { gatewayHarness, type CaseHooks, type Harness, type HarnessCase } from "../src/harness.ts";
import { main, type ProgramDeps } from "../src/program.ts";
import { readRecord, writeRecord, type ReleaseRecord } from "../src/release/record.ts";
import { factoryFor, FIXTURE_WORKSPACE, makeConfig, PLUGIN, ScriptedAdapter, text, toolCall } from "./helpers.ts";
import { gate } from "./release-repo.ts";

const SHA = "f".repeat(40);
const TREES: Record<string, string> = { skills: "1".repeat(40), adapters: "2".repeat(40), fixtures: "3".repeat(40) };
const PLUGIN_ROOT = join(PLUGIN.skills, "..");

/** A model that calls get_context once, answers, and passes every assertion when graded. */
function passingAdapter(pass = true): ScriptedAdapter {
  return new ScriptedAdapter([], (req: CompletionRequest) => {
    if (req.purpose === "eval-grade") {
      const user = (req.messages[0]!.content[0] as { text: string }).text;
      const assertions = [...user.matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]!);
      return text(JSON.stringify({ results: assertions.map((a) => ({ assertion: a, pass, reason: "graded" })) }));
    }
    const last = req.messages.at(-1)!;
    if (last.content.some((p) => p.type === "tool_result")) return text("Done.");
    return toolCall("get_context", {});
  });
}

function harnessDeps(over: Partial<ProgramDeps> = {}): { deps: ProgramDeps; lines: string[]; root: string } {
  const lines: string[] = [];
  const root = mkdtempSync(join(tmpdir(), "artemis-cli-"));
  return {
    lines,
    root,
    deps: {
      out: (l) => lines.push(l),
      root,
      env: { ARTEMIS_SKILLS_DIR: PLUGIN_ROOT },
      config: async () => makeConfig(),
      adapterFactory: factoryFor(passingAdapter()),
      git: { head: () => SHA, dirty: () => [], changedIn: () => [], now: async () => ({ head: SHA, changed: [], newest: 0 }), sharedDir: () => join(root, "git-shared"), root: () => root, tree: (_rev, path) => TREES[path] ?? null, files: () => ["skills/demo-post/SKILL.md", "skills/demo-report/SKILL.md", "skills/conventions/SKILL.md"], show: (_r: string, p: string) => { if (p === "release-gate/gate.json") return gate("demo-report"); try { return readFileSync(p.startsWith("src/") ? join(import.meta.dirname, "..", p) : join(PLUGIN.skills, "..", p), "utf8"); } catch { return null; } }, blobs: () => ({}), distance: () => null, resolve: (ref: string) => ref, touched: () => false },
      detectClaude: () => ({ signedIn: false, planBilling: false }),
      ...over,
    },
  };
}

describe("the gateway harness in a release", () => {
  const run = async (adapter: ScriptedAdapter, over: Partial<CaseHooks> = {}) => {
    const done: HarnessCase[] = [];
    const hooks: CaseHooks = { only: new Set([1]), before: async () => undefined, done: async (c) => void done.push(c), ...over };
    const res = gatewayHarness({ config: makeConfig(), fixtureDir: FIXTURE_WORKSPACE, plugin: PLUGIN, adapterFactory: factoryFor(adapter) })("demo-report", undefined, hooks);
    return { done, res: await res.catch((e: unknown) => e) };
  };

  it("runs only the cases asked for and tells of each with its own receipt", async () => {
    const { done } = await run(passingAdapter());
    expect(done).toMatchObject([{ id: 1, receipt: { models: ["claude-haiku-5-5", "claude-sonnet-5-5"] } }]);
    expect(done[0]!.unfinished).toBeUndefined();
    expect((await run(passingAdapter(), { only: new Set() })).done).toEqual([]);
  });

  it("marks a grade that cannot be read as unfinished, and a run that never ends as a failure", async () => {
    const unreadable = new ScriptedAdapter([], (req: CompletionRequest) => (req.purpose === "eval-grade" ? text("no json") : text("Done.")));
    expect((await run(unreadable)).done[0]!.unfinished).toMatch(/no JSON/);
    const endless = new ScriptedAdapter([], () => toolCall("get_context", {}));
    const [c] = (await run(endless)).done;
    expect(c!.error).toMatch(/agent loop hit 20 turns/);
    expect(c!.unfinished).toBeUndefined();
  });

  it("starts nothing when `before` refuses", async () => {
    const { done, res } = await run(passingAdapter(), { before: async () => { throw new TreeChangedError("moved"); } });
    expect(String(res)).toMatch(/moved/);
    expect(done).toEqual([]);
  });
});

describe("artemis eval", () => {
  it("runs one skill through the gateway and prints the receipt", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["eval", "demo-report", "--fixtures", FIXTURE_WORKSPACE], deps)).toBe(0);
    expect(lines[0]).toMatch(/^PASS demo-report \(\$\d+\.\d{4}, \d+ in \/ \d+ out, claude-haiku-5-5, claude-sonnet-5-5\)/);
    expect(lines.at(-1)).toMatch(/^1 of 1 skills passed; cost \$/);
  });

  it("runs every skill with --all and exits 1 when one fails", async () => {
    const { deps, lines } = harnessDeps({ adapterFactory: factoryFor(passingAdapter(false)) });
    expect(await main(["eval", "--all", "--fixtures", FIXTURE_WORKSPACE], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/^0 of 2 skills passed/);
    expect(lines.some((l) => l.startsWith("FAIL demo-report"))).toBe(true);
  });

  it("refuses no skill, an unknown skill and an unknown harness", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["eval"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("artemis: name a skill or pass --all");
    expect(await main(["eval", "nope"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("artemis: unknown skill nope");
    expect(await main(["eval", "demo-report", "--harness", "other"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--harness must be gateway or claude-code/);
  });

  it("selects the Claude Code harness and reports a harness error per skill", async () => {
    const seen: string[] = [];
    const cc = (): Harness => async (skill) => {
      seen.push(skill);
      if (skill === "demo-post") throw new Error("claude not logged in");
      return { cases: [{ id: 1, results: [{ assertion: "a", pass: true, reason: "" }] }], receipt: { models: ["claude-x"], inputTokens: 3, outputTokens: 4, costUsd: 0.25 } };
    };
    const { deps, lines } = harnessDeps({ claudeCode: cc });
    expect(await main(["eval", "--all", "--harness", "claude-code"], deps)).toBe(1);
    expect(seen).toEqual(["demo-post", "demo-report"]);
    expect(lines).toContain("FAIL demo-post: claude not logged in");
    expect(lines).toContain("PASS demo-report ($0.2500, 3 in / 4 out, claude-x)");
  });

  it("runs Claude Code evals on Haiku 5.5 when no model is set, never on the CLI's default", async () => {
    const given: unknown[] = [];
    const cc = (_p?: unknown, _d?: unknown, models?: unknown): Harness => (given.push(models), async () => ({ cases: [{ id: 1, results: [{ assertion: "a", pass: true, reason: "" }] }], receipt: { models: ["claude-haiku-5-5"], inputTokens: 1, outputTokens: 1, costUsd: 0.01 } }));
    const { deps, lines } = harnessDeps({ claudeCode: cc });
    expect(await main(["eval", "demo-report", "--harness", "claude-code"], deps)).toBe(0);
    expect(given).toEqual([{ model: "claude-haiku-5-5", graderModel: "claude-haiku-5-5" }]);
    expect(lines[0]).toBe("Models: session claude-haiku-5-5, grader claude-haiku-5-5 (the release models; set ARTEMIS_MODEL_DRAFT or ARTEMIS_MODEL_JUDGE to change them).");
  });

  it("honours ARTEMIS_MODEL_DRAFT and ARTEMIS_MODEL_JUDGE for Claude Code evals, each on its own", async () => {
    const given: unknown[] = [];
    const cc = (_p?: unknown, _d?: unknown, models?: unknown): Harness => (given.push(models), async () => ({ cases: [], receipt: { models: [], inputTokens: 0, outputTokens: 0, costUsd: 0 } }));
    const { deps, lines } = harnessDeps({ claudeCode: cc });
    const env = { ...deps.env, ARTEMIS_MODEL_DRAFT: "claude-sonnet-5-5" };
    await main(["eval", "demo-report", "--harness", "claude-code"], { ...deps, env });
    await main(["eval", "demo-report", "--harness", "claude-code"], { ...deps, env: { ...env, ARTEMIS_MODEL_JUDGE: "claude-opus-5-5" } });
    expect(given).toEqual([
      { model: "claude-sonnet-5-5", graderModel: "claude-haiku-5-5" },
      { model: "claude-sonnet-5-5", graderModel: "claude-opus-5-5" },
    ]);
    expect(lines).toContain("Models: session claude-sonnet-5-5, grader claude-opus-5-5 (from your settings).");
  });

  it("honours models set in a config file for Claude Code evals", async () => {
    const given: unknown[] = [];
    const cc = (_p?: unknown, _d?: unknown, models?: unknown): Harness => (given.push(models), async () => ({ cases: [], receipt: { models: [], inputTokens: 0, outputTokens: 0, costUsd: 0 } }));
    const { deps } = harnessDeps({ claudeCode: cc });
    const file = join(mkdtempSync(join(tmpdir(), "artemis-cfg-")), "artemis.config.ts");
    writeFileSync(file, 'export default { models: { judge: "claude-sonnet-5-5" } };\n');
    await main(["--config", file, "eval", "demo-report", "--harness", "claude-code"], deps);
    expect(given).toEqual([{ model: "claude-haiku-5-5", graderModel: "claude-sonnet-5-5" }]);
  });

  it("prints help and exits 0", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["--help"], deps)).toBe(0);
    expect(lines.join("\n")).toContain("approve");
  });
});

/** A repo root holding the test plugin's skills and adapters and the fixture workspace, as release reads them. */
function releaseDeps(over: Partial<ProgramDeps> = {}): { deps: ProgramDeps; lines: string[]; root: string } {
  const made = harnessDeps(over);
  cpSync(PLUGIN.skills, join(made.root, "skills"), { recursive: true });
  cpSync(PLUGIN.adapters, join(made.root, "adapters"), { recursive: true });
  cpSync(FIXTURE_WORKSPACE, join(made.root, "fixtures", "workspace"), { recursive: true });
  return { ...made, deps: { ...made.deps, env: {}, ...over } };
}

function sealedFileWith(cases: unknown[]): string {
  const file = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
  writeFileSync(file, JSON.stringify(cases));
  return file;
}

describe("artemis release, status and approve", () => {
  it("runs the gateway on Haiku 5.5 for the session and the grader, whatever the config says", async () => {
    const adapter = passingAdapter();
    const { deps, root } = releaseDeps({ adapterFactory: factoryFor(adapter), config: async () => makeConfig({ models: { keys: { anthropic: "sk-ant-test-key-0000000000" }, draft: "claude-opus-5-5" } }) });
    const sealed = sealedFileWith([{ skill: "demo-report", prompt: "p", assertions: ["a"] }]);
    expect(await main(["release", "--full", "--yes", "--harness", "gateway", "--sealed", sealed], deps)).toBe(0);
    expect(new Set(adapter.requests.map((r) => r.model))).toEqual(new Set(["claude-haiku-5-5"]));
    expect((readRecord(join(root, "releases"), SHA) as ReleaseRecord).configured_models).toEqual({ draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" });
  });

  it("writes the record for HEAD, then approve stores the approval in it", async () => {
    const { deps, lines, root } = releaseDeps();
    const sealed = sealedFileWith([{ skill: "demo-report", prompt: "SECRET weekly numbers", assertions: ["SECRET assertion"] }]);
    const code = await main(["release", "--full", "--yes", "--sealed", sealed], deps);
    expect(code).toBe(0);
    expect(lines).toContain("sealed 1: 3/3");
    expect(lines.join("\n")).not.toContain("SECRET");
    const record = readRecord(join(root, "releases"), SHA) as ReleaseRecord;
    expect(record).toMatchObject({ passed: true, scope: "all", k: 3, harness: "gateway", trees: TREES });
    expect(Object.keys(record.skills)).toEqual(["demo-post", "demo-report"]);

    expect(await main(["release", "status", SHA.slice(0, 8)], deps)).toBe(1);
    expect(lines.at(-1)).toContain("not approved; does not ship");
    expect(await main(["approve", SHA.slice(0, 8), "--by", "Tessa"], deps)).toBe(0);
    expect(lines.at(-1)).toBe(`approved ${SHA} by Tessa; commit releases/${SHA}.json`);
    expect(await main(["release", "status", SHA], deps)).toBe(0);
    expect(lines.at(-1)).toMatch(/approved by Tessa at .*; ships$/);
    expect(await main(["verify", SHA.slice(0, 10)], deps)).toBe(0);
    expect(lines.at(-1)).toBe(`${SHA}: verified`);
    const moved = { ...deps, git: { ...deps.git!, tree: (_r: string, p: string) => (p === "skills" ? "9".repeat(40) : TREES[p] ?? null) } };
    expect(await main(["verify", SHA], moved)).toBe(1);
    expect(lines.join("\n")).toMatch(/skills tree/);
    expect(await main(["approve", SHA, "--by", "Other"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/already approved by Tessa/);
    expect(await main(["approve", SHA, "--by", "Other", "--force"], deps)).toBe(0);
    expect(JSON.parse(readFileSync(join(root, "releases", `${SHA}.json`), "utf8")).approval.by).toBe("Other");
  });

  it("refuses a dirty tree before asking to run (review LOW)", async () => {
    const asked: string[] = [];
    const { deps, lines } = releaseDeps();
    const dirty = { ...deps, git: { ...deps.git!, dirty: () => ["skills/demo-post/SKILL.md"] }, confirm: async (q: string) => (asked.push(q), true) };
    const sealed = sealedFileWith([{ skill: "demo-report", prompt: "p", assertions: ["a"] }]);
    expect(await main(["release", "--full", "--sealed", sealed], dirty)).toBe(1);
    expect(lines.at(-1)).toMatch(/uncommitted changes/);
    expect(asked).toEqual([]);
  });

  it("reads sealed cases from ARTEMIS_SEALED_CASES, narrows with --skills, and refuses without sealed cases", async () => {
    const { deps, lines, root } = releaseDeps();
    expect(await main(["release"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/no sealed cases/);
    const sealed = sealedFileWith([{ skill: "demo-post", prompt: "p", assertions: ["a"] }]);
    expect(await main(["release", "--yes", "--skills", "demo-report"], { ...deps, env: { ARTEMIS_SEALED_CASES: sealed } })).toBe(0);
    expect((readRecord(join(root, "releases"), SHA) as ReleaseRecord).scope).toEqual(["demo-report"]);
    expect(await main(["approve", SHA, "--by", "Tessa"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/covers only demo-report/);
    expect(await main(["release", "--k", "0", "--sealed", sealed], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--k must be a positive integer/);
    expect(await main(["release", "--full", "--yes", "--k", "2", "--sealed", sealed], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--k must be 3/);
  });

  it("release refuses any override of the evaluated tree", async () => {
    const sealed = sealedFileWith([{ skill: "demo-post", prompt: "p", assertions: ["a"] }]);
    for (const env of [{ ARTEMIS_SKILLS_DIR: PLUGIN_ROOT }, { ARTEMIS_PLUGIN_DIR: PLUGIN_ROOT }]) {
      const { deps, lines } = releaseDeps({ env });
      expect(await main(["release", "--sealed", sealed], deps)).toBe(1);
      expect(lines.at(-1)).toMatch(/refuses .*ARTEMIS_(SKILLS|PLUGIN)_DIR/);
    }
    const { deps, lines } = releaseDeps();
    expect(await main(["release", "--sealed", sealed, "--fixtures", FIXTURE_WORKSPACE], deps)).toBe(1);
    expect(lines.join("\n")).toMatch(/unknown option '--fixtures'/);
    const other = releaseDeps();
    const elsewhere = { ...other.deps, git: { ...other.deps.git!, root: () => "/somewhere/else" } };
    expect(await main(["release", "--sealed", sealed], elsewhere)).toBe(1);
    expect(other.lines.at(-1)).toMatch(/not the git root/);
  });

  it("verify fails for an unknown or unapproved sha", async () => {
    const { deps, lines } = releaseDeps();
    expect(await main(["verify", "1234567"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/no release record/);
  });

  it("status of an unknown sha says not checked", async () => {
    const { deps, lines, root } = harnessDeps();
    expect(await main(["release", "status", "1234567"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("1234567: not checked, not approved");
    writeRecord(join(root, "releases"), {
      sha: SHA, created_at: "t", k: 3, harness: "gateway", scope: "all", trees: TREES as { skills: string; adapters: string; fixtures: string }, models: [], tokens: { input: 0, output: 0 }, cost_usd: 0,
      skills: {}, sealed: { count: 0, cases: {}, passed: true, manifest_sha256: "e".repeat(64) }, passed: false,
    });
    expect(await main(["release", "status", SHA], deps)).toBe(1);
    expect(lines.at(-1)).toContain("failed");
  });
});

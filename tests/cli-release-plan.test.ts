import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Harness } from "../src/harness.ts";
import { main, type ProgramDeps } from "../src/program.ts";
import { RELEASE_MODELS_FILE } from "../src/release/release-models-reader.ts";
import { DEFAULT_COST_PER_RUN, JUDGE_SHARE } from "../src/release/plan.ts";
import { GATED_FILES, skill, makeRepo, stubFingerprinter, type TestRepo } from "./release-repo.ts";

/** The test catalog carries the real src/release/models.ts, as every commit from now on does. */
const MODELS_TEXT = readFileSync(join(import.meta.dirname, "..", RELEASE_MODELS_FILE), "utf8");

/** Passes every case; reads a skill's own eval ids from the repo at HEAD. */
function fakeClaudeCode(repo: TestRepo, calls: string[]): Harness {
  return async (name, cases) => {
    calls.push(cases ? `${name}:sealed` : name);
    const ids = cases
      ? cases.map((c) => ({ id: c.id, assertions: c.assertions }))
      : (JSON.parse(repo.git.show(repo.git.head(), `skills/${name}/evals/evals.json`) ?? '{"evals":[]}') as { evals: { id: number; assertions: string[] }[] }).evals;
    return { cases: ids.map((c) => ({ id: c.id, results: c.assertions.map((assertion) => ({ assertion, pass: true, reason: "ok" })) })), receipt: { models: ["claude-haiku-5-5"], inputTokens: 10, outputTokens: 1, costUsd: 0.2 } };
  };
}

function setup(over: Partial<ProgramDeps> = {}) {
  const repo = makeRepo({ ...GATED_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
  const lines: string[] = [];
  const calls: string[] = [];
  const asked: string[] = [];
  const deps: ProgramDeps = {
    out: (l) => lines.push(l),
    root: repo.dir,
    git: repo.git,
    env: {},
    detectClaude: () => ({ signedIn: true, planBilling: true }),
    claudeCode: () => fakeClaudeCode(repo, calls),
    confirm: async (q) => (asked.push(q), true),
    // These repos hold no probe: a stub fingerprints each skill by its folder
    // (tests/release-fingerprint.test.ts runs the real probe).
    fingerprinter: stubFingerprinter(repo),
    ...over,
  };
  return { repo, lines, calls, asked, deps };
}

function sealedFile(skills: string[]): string {
  const file = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
  writeFileSync(file, JSON.stringify(skills.map((s, i) => ({ skill: s, prompt: `SECRET ${i}`, assertions: ["SECRET a"] }))));
  return file;
}

/** The default estimate with its draft share scaled from Sonnet 5.5 to Haiku 5.5 (a third of the price). */
const FACTOR = (1 - JUDGE_SHARE) / 3 + JUDGE_SHARE;
const per = (runs: number): string => `$${(runs * DEFAULT_COST_PER_RUN.low * FACTOR).toFixed(2)} to $${(runs * DEFAULT_COST_PER_RUN.high * FACTOR).toFixed(2)}`;
const SCALED = "the default per-case estimate, scaled by price from draft claude-sonnet-5-5 and judge claude-haiku-5-5; no release receipts yet";

describe("artemis approve-base and release --plan", () => {
  it("accepts a bootstrap base, then plans a changed-only release against it with no model calls", async () => {
    const { repo, lines, calls, deps } = setup();
    expect(await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "Quiver pins it today"], deps)).toBe(0);
    expect(lines.at(-1)).toMatch(new RegExp(`^accepted ${repo.first} as a bootstrap base by Tessa`));
    expect(JSON.parse(readFileSync(join(repo.dir, "releases", `${repo.first}.json`), "utf8"))).toMatchObject({ kind: "bootstrap-base", reason: "Quiver pins it today" });
    expect(await main(["verify", repo.first], deps)).toBe(1);
    expect(lines.join("\n")).toMatch(/bootstrap base.*never ships/);

    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    lines.length = 0;
    expect(await main(["release", "--plan"], deps)).toBe(0);
    expect(lines).toEqual([
      `Release plan for ${head.slice(0, 7)}, compared with base ${repo.first.slice(0, 7)}.`,
      "Compared by eval fingerprint: what each skill's evals send, what their tools return, and how runs are graded.",
      "Changed-only release: 1 of 3 skills.",
      "  beta: its folder changed; its eval fingerprint changed",
      "Never tested by any release: 2 skills.",
      "Eval cases: 1 x k=3 = 3 runs.",
      "Sealed cases: not counted here (no sealed set at hand).",
      "Models: draft claude-haiku-5-5, judge claude-haiku-5-5 (the release models in src/release/models.ts).",
      `Total: 3 runs. Estimated cost: ${per(3)} (from ${SCALED}).`,
      "Harness: claude-code. This bills your Claude plan, not per token; the estimate is what the gateway would charge. A large run can reach the plan's usage limits.",
    ]);
    expect(calls).toEqual([]);
  });

  it("counts the sealed cases it would run when they are at hand", async () => {
    const { repo, lines, deps } = setup();
    await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps);
    repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    lines.length = 0;
    expect(await main(["release", "--plan", "--sealed", sealedFile(["alpha", "beta", "gamma", "beta", "alpha"]), "--sealed-sample", "2"], deps)).toBe(0);
    expect(lines).toContain("Sealed cases: 4 of 5 (2 for the skills above, a sample of 2) x k=3 = 12 runs.");
    expect(lines.join("\n")).toContain(`Total: 15 runs. Estimated cost: ${per(15)}`);
  });

  it("runs the fixed sample, not the catalog, when a shared input changed", async () => {
    const { repo, lines, deps } = setup();
    await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps);
    repo.commit({ "skills/conventions/SKILL.md": skill("conventions", "none", "2") });
    lines.length = 0;
    // When the commits cannot be fingerprinted, the path rule decides.
    const noProbe = { ...deps, fingerprinter: () => ({ ok: false as const, reason: "no probe here" }) };
    expect(await main(["release", "--plan"], noProbe)).toBe(0);
    expect(lines[0]).toMatch(/^Could not fingerprint base [0-9a-f]{7} \(no probe here\)\. Using the path rule instead/);
    expect(lines).toContain("Changed-only release: 1 of 3 skills.");
    expect(lines).toContain("A shared piece changed, so the fixed sample in release-gate/gate.json runs too (1 more): gamma.");
    expect(lines).toContain("  - the conventions (skills/conventions/) changed: skills/conventions/SKILL.md");
    expect(lines).toContain("Not tested, although a shared piece they use changed: 2 skills. The record lists them as carried over.");
    expect(lines).toContain("Eval cases: 3 x k=3 = 9 runs.");
  });

  it("without an approved base, --plan says how to get one and shows the full release", async () => {
    const { lines, deps } = setup({ detectClaude: () => ({ signedIn: false, planBilling: false }) });
    expect(await main(["release", "--plan"], deps)).toBe(0);
    expect(lines[0]).toMatch(/^No approved base to compare with\. Accept a first base with `artemis approve-base/);
    expect(lines).toContain("Full release: every skill runs (3 skills).");
    expect(lines).toContain("Harness: gateway. This bills your model provider per token.");
    expect(lines.at(-1)).toMatch(/Claude Code is not signed in here/);
  });

  it("a release without a base, --full or --plan is refused before any model call", async () => {
    const { lines, calls, deps } = setup();
    expect(await main(["release", "--sealed", sealedFile(["alpha"])], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/No approved base to compare with/);
    expect(calls).toEqual([]);
  });
});

describe("artemis release, changed-only", () => {
  it("asks before running, runs only the changed skills on Claude Code, and the result verifies", async () => {
    const { repo, lines, calls, asked, deps } = setup();
    await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps);
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    const sealed = sealedFile(["alpha", "beta", "gamma"]);

    expect(await main(["release", "--sealed", sealed], { ...deps, confirm: async () => false })).toBe(1);
    expect(lines.at(-1)).toBe("Stopped. Nothing ran.");
    expect(calls).toEqual([]);

    lines.length = 0;
    expect(await main(["release", "--sealed", sealed, "--sealed-sample", "1"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--sealed-sample must be at least 5/);
    expect(await main(["release", "--sealed", sealed], deps)).toBe(0);
    expect(asked).toEqual(["Run this release? [y/N] "]);
    expect(calls.filter((c) => !c.endsWith(":sealed"))).toEqual(["beta", "beta", "beta"]);
    expect(lines.join("\n")).not.toContain("SECRET");
    const record = JSON.parse(readFileSync(join(repo.dir, "releases", `${head}.json`), "utf8"));
    expect(record).toMatchObject({ scope: "changed", base: repo.first, changed_skills: ["beta"], sample_skills: [], shared_changes: [], carried_over: [], never_tested: ["alpha", "gamma"], rule: 2, harness: "claude-code", passed: true });
    expect(Object.keys(record.skills)).toEqual(["beta"]);
    expect(record.skills.beta).toEqual({ passed: true, cases: { "1": { passed: true, safety: [], runs: ["+", "+", "+"] } } });
    expect(record.sealed.run).toEqual([1, 2, 3]);

    expect(await main(["approve", head, "--by", "Tessa"], deps)).toBe(0);
    expect(await main(["verify", head, "--sealed", sealed], deps)).toBe(0);
    expect(lines.at(-1)).toBe(`${head}: verified`);
    expect(await main(["release", "status", head], deps)).toBe(0);
    expect(lines.at(-1)).toMatch(/changed-only since [0-9a-f]{7}: 1 skill\(s\), sample of 0, 0 carried over untested, 2 never tested.*ships$/);
  }, 60_000);

  it("runs Claude Code on Haiku 5.5 for the session and the grader, and records those models", async () => {
    const given: unknown[] = [];
    const { repo, lines, deps } = setup();
    deps.claudeCode = (_print, _dir, models) => (given.push(models), fakeClaudeCode(repo, []));
    await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps);
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    expect(await main(["release", "--yes", "--harness", "claude-code", "--sealed", sealedFile(["beta"])], { ...deps, env: { ARTEMIS_MODEL_DRAFT: "claude-opus-5-5" } })).toBe(0);
    expect(given).toEqual([{ model: "claude-haiku-5-5", graderModel: "claude-haiku-5-5" }]);
    expect(lines).toContain("Models: draft claude-haiku-5-5, judge claude-haiku-5-5 (the release models in src/release/models.ts).");
    expect(lines).toContain("Releases ignore ARTEMIS_MODEL_DRAFT, ARTEMIS_MODEL_JUDGE and the config file's models.");
    const record = JSON.parse(readFileSync(join(repo.dir, "releases", `${head}.json`), "utf8"));
    expect(record.configured_models).toEqual({ draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" });
    expect(await main(["approve", head, "--by", "Tessa"], deps)).toBe(0);
  });

  it("--full runs every skill even with a base", async () => {
    const { repo, calls, deps } = setup();
    await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps);
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    expect(await main(["release", "--full", "--yes", "--sealed", sealedFile(["alpha"])], deps)).toBe(0);
    expect(new Set(calls.filter((c) => !c.endsWith(":sealed")))).toEqual(new Set(["alpha", "beta", "gamma"]));
    expect(JSON.parse(readFileSync(join(repo.dir, "releases", `${head}.json`), "utf8")).scope).toBe("all");
  });

  it("--full records the commit's fingerprints and probe, so the record can serve as a base (review M4)", async () => {
    const { repo, deps } = setup();
    const probe = { version: 3, sha256: "a".repeat(64), commit: repo.first };
    const fp = { ...deps, fingerprinter: () => ({ ok: true as const, skills: { alpha: "1".repeat(64), beta: "2".repeat(64), gamma: "3".repeat(64) }, probe }) };
    expect(await main(["release", "--full", "--yes", "--sealed", sealedFile(["alpha"])], fp)).toBe(0);
    const record = JSON.parse(readFileSync(join(repo.dir, "releases", `${repo.first}.json`), "utf8"));
    expect(record).toMatchObject({ scope: "all", fingerprints: { alpha: "1".repeat(64) }, probe });
  });

  it("refuses --base that is not approved, and a bad --sealed-sample", async () => {
    const { repo, lines, deps } = setup();
    repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    expect(await main(["release", "--plan", "--base", repo.first], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/has no approved release record or bootstrap base/);
    expect(await main(["release", "--plan", "--sealed-sample", "-1"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--sealed-sample/);
  });
});

describe("cost estimate and Claude login detection", () => {
  it("estimates per-run cost from recent release receipts", async () => {
    const { costPerRun } = await import("../src/release/plan.ts");
    const { writeRecord } = await import("../src/release/record.ts");
    const dir = mkdtempSync(join(tmpdir(), "artemis-cost-"));
    expect(costPerRun(dir).source).toMatch(/default/);
    const rec = (sha: string, cost: number, at: string) => ({
      sha, created_at: at, k: 3, harness: "gateway" as const, scope: "all" as const, trees: { skills: "1".repeat(40), adapters: "2".repeat(40), fixtures: "3".repeat(40) },
      models: [], tokens: { input: 0, output: 0 }, cost_usd: cost, skills: { a: { passed: true, cases: { "1": 3 } } },
      sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) }, passed: true,
    });
    writeRecord(dir, rec("a".repeat(40), 0.6, "2026-12-01"));
    const one = costPerRun(dir);
    expect([one.low, one.high, one.source]).toEqual([expect.closeTo(0.08), expect.closeTo(0.125), "the last 1 release receipt"]);
    writeRecord(dir, rec("b".repeat(40), 1.2, "2026-12-02"));
    const two = costPerRun(dir);
    expect([two.low, two.high, two.source]).toEqual([expect.closeTo(0.1), expect.closeTo(0.2), "the last 2 release receipts"]);
  });

  it("reads `claude auth status --json` and treats any failure as signed out", async () => {
    const { detectClaudeLogin } = await import("../src/program.ts");
    const { chmodSync } = await import("node:fs");
    const bin = (json: string, code = 0): string => {
      const file = join(mkdtempSync(join(tmpdir(), "artemis-claude-")), "claude");
      writeFileSync(file, `#!/bin/sh\necho '${json}'\nexit ${code}\n`);
      chmodSync(file, 0o755);
      return file;
    };
    const env = (b: string) => ({ CLAUDE_BIN: b, PATH: process.env["PATH"] });
    expect(detectClaudeLogin(env(bin('{"loggedIn":true,"authMethod":"claude.ai"}')))).toEqual({ signedIn: true, planBilling: true });
    expect(detectClaudeLogin(env(bin('{"loggedIn":true,"authMethod":"api_key"}')))).toEqual({ signedIn: true, planBilling: false });
    expect(detectClaudeLogin(env(bin('{"loggedIn":false}', 1)))).toEqual({ signedIn: false, planBilling: false });
    expect(detectClaudeLogin(env(bin("not json")))).toEqual({ signedIn: false, planBilling: false });
    expect(detectClaudeLogin(env("/nonexistent/claude"))).toEqual({ signedIn: false, planBilling: false });
  });
});

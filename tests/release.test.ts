import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigError } from "../src/errors.ts";
import type { CaseResult, EvalCase } from "../src/eval/index.ts";
import type { Harness } from "../src/harness.ts";
import type { Git } from "../src/release/git.ts";
import { approve, formatStatus, isApproved, readRecord, resolveSha, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { release } from "../src/release/run.ts";
import { asEvalCases, isInside, loadSealedCases, SEALED_ID_BASE, sealedLine, sealedManifest } from "../src/release/sealed.ts";
import { fixedNow } from "./helpers.ts";
import { gate, marks } from "./release-repo.ts";

const SHA = "a".repeat(40);
const SHA2 = "ab" + "c".repeat(38);
const TREES = { skills: "1".repeat(40), adapters: "2".repeat(40), fixtures: "3".repeat(40) };
const tmp = (): string => mkdtempSync(join(tmpdir(), "artemis-release-"));

function baseRecord(over: Partial<ReleaseRecordInput> = {}): ReleaseRecordInput {
  return {
    sha: SHA,
    created_at: "2026-12-01T10:00:00.000Z",
    k: 3,
    harness: "gateway",
    configured_models: { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" },
    scope: "all",
    trees: TREES,
    models: ["claude-sonnet-5-5"],
    tokens: { input: 10, output: 5 },
    cost_usd: 0.01,
    skills: { brief: { passed: true, cases: { "1": 3 } } },
    sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) },
    passed: true,
    ...over,
  };
}

const SECRET_PROMPT = "SEALED-PROMPT-do-not-print";
const SECRET_ASSERTION = "SEALED-ASSERTION-do-not-print";

function sealedFile(dir: string, cases: unknown[], name = "cases.json"): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, JSON.stringify(cases));
  return file;
}

const MODELS = { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" };

describe("release records", () => {
  it("writes and reads a record by its full sha, and refuses a record filed under another sha", () => {
    const dir = tmp();
    writeRecord(dir, baseRecord());
    expect(readRecord(dir, SHA)).toMatchObject({ sha: SHA, passed: true, approval: null });
    expect(readRecord(dir, SHA2)).toBeNull();
    writeFileSync(join(dir, `${SHA2}.json`), readFileSync(join(dir, `${SHA}.json`)));
    expect(() => readRecord(dir, SHA2)).toThrow(/holds the record for/);
    expect(() => writeRecord(dir, baseRecord({ sha: "abc" }))).toThrow();
  });

  it("resolves a unique prefix to the full sha", () => {
    const dir = tmp();
    writeRecord(dir, baseRecord());
    writeRecord(dir, baseRecord({ sha: SHA2 }));
    expect(resolveSha(dir, "aaaaaaa")).toBe(SHA);
    expect(resolveSha(dir, SHA2.toUpperCase())).toBe(SHA2);
    expect(() => resolveSha(dir, "abc")).toThrow(/7 to 40/);
    expect(() => resolveSha(dir, "fffffff")).toThrow(/no release record/);
    writeRecord(dir, baseRecord({ sha: "ab" + "d".repeat(38) }));
    expect(() => resolveSha(dir, "ab" + "ccccc")).not.toThrow();
    expect(() => resolveSha(join(dir, "missing"), "abcdefa")).toThrow(/no release record/);
  });

  it("approves only a passed, full check, and only once without --force", () => {
    const dir = tmp();
    writeRecord(dir, baseRecord());
    expect(isApproved(dir, SHA)).toBe(false);
    const r = approve(dir, SHA.slice(0, 10), { by: "Tessa", now: fixedNow("2026-12-01T12:00:00.000Z") });
    expect(r.approval).toEqual({ sha: SHA, by: "Tessa", at: "2026-12-01T12:00:00.000Z" });
    expect(isApproved(dir, SHA)).toBe(true);
    expect(() => approve(dir, SHA, { by: "Someone" })).toThrow(/already approved by Tessa/);
    expect(approve(dir, SHA, { by: "Someone", force: true }).approval?.by).toBe("Someone");
    expect(() => approve(dir, SHA, { by: "  " })).toThrow(/--by/);

    writeRecord(dir, baseRecord({ sha: SHA2, passed: false }));
    expect(() => approve(dir, SHA2, { by: "Tessa" })).toThrow(/did not pass/);
    const partial = "b".repeat(40);
    writeRecord(dir, baseRecord({ sha: partial, scope: ["brief"] }));
    expect(() => approve(dir, partial, { by: "Tessa" })).toThrow(/covers only brief/);
    expect(() => approve(dir, "e".repeat(40), { by: "Tessa" })).toThrow(ConfigError);
    const short = "d".repeat(40);
    writeRecord(dir, baseRecord({ sha: short, k: 2, skills: { brief: { passed: true, cases: { "1": 2 } } }, sealed: { count: 1, cases: { "1": 2 }, passed: true, manifest_sha256: "e".repeat(64) } }));
    expect(() => approve(dir, short, { by: "Tessa" })).toThrow(/k >= 3/);
  });

  it("isApproved needs the check and the approval for the same sha", () => {
    const dir = tmp();
    expect(isApproved(dir, SHA)).toBe(false);
    expect(isApproved(dir, "not-a-sha")).toBe(false);
    writeRecord(dir, baseRecord({ passed: false, approval: { sha: SHA, by: "Tessa", at: "x" } }));
    expect(isApproved(dir, SHA)).toBe(false);
    writeRecord(dir, baseRecord({ approval: { sha: SHA, by: "Tessa", at: "x" } }), { force: true });
    expect(isApproved(dir, SHA)).toBe(true);
    // An approved record copied under another sha does not approve that sha.
    writeFileSync(join(dir, `${SHA2}.json`), readFileSync(join(dir, `${SHA}.json`)));
    expect(isApproved(dir, SHA2)).toBe(false);
  });

  it("refuses to overwrite a full or approved record without force", () => {
    const dir = tmp();
    writeRecord(dir, baseRecord());
    expect(() => writeRecord(dir, baseRecord({ passed: false }))).toThrow(/already has a record/);
    expect(writeRecord(dir, baseRecord({ passed: false }), { force: true }).passed).toBe(false);
    const narrow = tmp();
    writeRecord(narrow, baseRecord({ scope: ["brief"] }));
    expect(writeRecord(narrow, baseRecord({ scope: ["brief"], passed: false })).passed).toBe(false);
    writeRecord(narrow, baseRecord({ scope: ["brief"], approval: { sha: SHA, by: "T", at: "t" } }));
    expect(() => writeRecord(narrow, baseRecord({ scope: ["brief"] }))).toThrow(/already has a record/);
  });

  it("formats status lines", () => {
    expect(formatStatus(null, SHA)).toBe(`${SHA}: not checked, not approved`);
    const dir = tmp();
    const r = writeRecord(dir, baseRecord());
    expect(formatStatus(r, SHA)).toMatch(/checked .*passed.*not approved; does not ship$/);
    expect(formatStatus({ ...r, approval: { sha: SHA, by: "T", at: "now" } }, SHA)).toMatch(/approved by T at now; ships$/);
    expect(formatStatus({ ...r, scope: ["brief"] }, SHA)).toContain("only brief");
    // A record the rules reject never says "ships", even when approved.
    expect(formatStatus({ ...r, k: 2, approval: { sha: SHA, by: "T", at: "now" } }, SHA)).toMatch(/does not ship/);
  });
});

describe("sealed cases", () => {
  it("hashes the manifest: same cases same hash, any change a new hash, never the content", () => {
    const a = sealedCases(2);
    const m = sealedManifest(a);
    expect(m).toEqual({ sha256: sealedManifest(a).sha256, count: 2 });
    expect(m.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(sealedManifest([{ ...a[0]!, prompt: "changed" }, a[1]!]).sha256).not.toBe(m.sha256);
  });

  it("loads a file or a directory in file-name order, numbered by position", () => {
    const repo = tmp();
    const outside = tmp();
    const one = { skill: "brief", prompt: "p1", assertions: ["a1"] };
    const two = { skill: "decisions", prompt: "p2", assertions: ["a2"], expected_output: "e" };
    sealedFile(outside, [two], "b.json");
    sealedFile(outside, [one, one], "a.json");
    writeFileSync(join(outside, "notes.txt"), "ignored");
    const cases = loadSealedCases(outside, repo);
    expect(cases.map((c) => [c.number, c.skill])).toEqual([[1, "brief"], [2, "brief"], [3, "decisions"]]);
    expect(cases[0]!.expected_output).toBe("");
    expect(loadSealedCases(join(outside, "b.json"), repo)).toHaveLength(1);
    expect(asEvalCases(cases)[2]).toEqual({ id: SEALED_ID_BASE + 3, prompt: "p2", expected_output: "e", assertions: ["a2"], files: [] });
  });

  it("refuses a path inside the repo, including through a symlink", () => {
    const repo = tmp();
    const inside = sealedFile(join(repo, "private"), [{ skill: "brief", prompt: "p", assertions: ["a"] }]);
    expect(() => loadSealedCases(inside, repo)).toThrow(/outside the repo/);
    expect(() => loadSealedCases(repo, repo)).toThrow(/outside the repo/);
    const link = join(tmp(), "link.json");
    symlinkSync(inside, link);
    expect(() => loadSealedCases(link, repo)).toThrow(/outside the repo/);
    expect(isInside(repo, join(repo, "x", "y"))).toBe(true);
    expect(isInside(repo, tmp())).toBe(false);
  });

  it("reports invalid cases by number and field, never by content", () => {
    const repo = tmp();
    const dir = tmp();
    const bad = sealedFile(dir, [{ skill: "brief", prompt: SECRET_PROMPT, assertions: [] }]);
    try {
      loadSealedCases(bad, repo);
      expect.unreachable();
    } catch (err) {
      expect(String(err)).toContain("sealed case 1 is invalid (fields: assertions)");
      expect(String(err)).not.toContain(SECRET_PROMPT);
    }
    writeFileSync(join(dir, "x.json"), "{not json " + SECRET_PROMPT);
    expect(() => loadSealedCases(join(dir, "x.json"), repo)).toThrow(/not valid JSON$/);
    writeFileSync(join(dir, "y.json"), "{}");
    expect(() => loadSealedCases(join(dir, "y.json"), repo)).toThrow(/JSON array/);
    expect(() => loadSealedCases(join(dir, "missing.json"), repo)).toThrow(/not found/);
    expect(() => loadSealedCases(tmp(), repo)).toThrow(/no .json files/);
    expect(sealedLine(3, 2, 3)).toBe("sealed 3: 2/3");
  });
});

/** What the fake commit holds: the gate, and two skills with two cases each. */
const twoCases = JSON.stringify({ skill_name: "x", evals: [{ id: 1, prompt: "own 1", assertions: ["x"] }, { id: 2, prompt: "own 2", assertions: ["y"] }] });
const FILES: Record<string, string> = { "release-gate/gate.json": gate("brief"), "release-gate/safety/brief.json": marks("brief", {}), "release-gate/safety/decisions.json": marks("decisions", {}), "skills/brief/evals/evals.json": twoCases, "skills/decisions/evals/evals.json": twoCases };
const passed = { passed: true, safety: [], runs: ["+", "+", "+"] };

/** A harness that passes or fails cases by a rule, and records what it was asked to run. */
function fakeHarness(rule: (skill: string, c: EvalCase, run: number) => boolean | "throw"): { harness: Harness; calls: { skill: string; ids: number[] }[] } {
  const calls: { skill: string; ids: number[] }[] = [];
  const runs = new Map<string, number>();
  const harness: Harness = async (skill, cases) => {
    const list = cases ?? [
      { id: 1, prompt: "own 1", expected_output: "", assertions: ["x"], files: [] },
      { id: 2, prompt: "own 2", expected_output: "", assertions: ["y"], files: [] },
    ];
    const key = `${skill}:${cases ? "sealed" : "own"}`;
    const run = (runs.get(key) ?? 0) + 1;
    runs.set(key, run);
    calls.push({ skill, ids: list.map((c) => c.id) });
    const results: CaseResult[] = [];
    for (const c of list) {
      const r = rule(skill, c, run);
      if (r === "throw") throw new Error(`harness exploded on ${c.prompt}`);
      results.push({ id: c.id, results: c.assertions.map((a) => ({ assertion: a, pass: r, reason: `${c.prompt} ${a}` })) });
    }
    return { cases: results, receipt: { models: ["m1"], inputTokens: 100, outputTokens: 10, costUsd: 0.5 } };
  };
  return { harness, calls };
}

const git = (over: Partial<Git> = {}): Git => ({ head: () => SHA, dirty: () => [], changedIn: () => [], now: async () => ({ head: SHA, changed: [], newest: 0 }), root: () => "/repo", tree: (_rev, path) => TREES[path as keyof typeof TREES] ?? null, files: () => [], show: (_rev, path) => FILES[path] ?? null, blobs: () => ({}), distance: () => null, resolve: (ref) => ref, touched: () => false, ...over });

function sealedCases(n: number) {
  const repo = tmp();
  const file = sealedFile(
    tmp(),
    Array.from({ length: n }, (_, i) => ({ skill: i % 2 ? "decisions" : "brief", prompt: `${SECRET_PROMPT} ${i}`, assertions: [`${SECRET_ASSERTION} ${i}`] })),
  );
  return loadSealedCases(file, repo);
}

describe("artemis release", () => {
  it("runs evals and sealed cases k times, prints one line per sealed case and writes the record", async () => {
    const dir = tmp();
    const lines: string[] = [];
    // Sealed case 3 (id 100003) fails its second run.
    const { harness, calls } = fakeHarness((_s, c, run) => !(c.id === SEALED_ID_BASE + 3 && run === 2));
    const record = await release({ configuredModels: MODELS, git: git(), harness, harnessName: "gateway", skills: ["brief", "decisions"], scope: "all", sealed: sealedCases(3), k: 3, recordsDir: dir, out: (l) => lines.push(l), now: fixedNow("2026-12-01T10:00:00.000Z") });
    expect(calls.filter((c) => c.ids[0]! < SEALED_ID_BASE)).toHaveLength(6);
    expect(lines.filter((l) => l.startsWith("sealed "))).toEqual(["sealed 1: 3/3", "sealed 2: 3/3", "sealed 3: 2/3"]);
    const all = lines.join("\n");
    expect(all).not.toContain("SEALED-PROMPT");
    expect(all).not.toContain("SEALED-ASSERTION");
    expect(record).toMatchObject({ sha: SHA, k: 3, harness: "gateway", scope: "all", trees: TREES, models: ["m1"], passed: false, approval: null });
    expect(record.skills["brief"]).toEqual({ passed: true, cases: { "1": passed, "2": passed } });
    // These sealed cases mark no safety checks, so every check is one and 2 of 3 is not enough.
    expect(record.sealed).toMatchObject({ count: 3, passed: false, cases: { "1": { passed: true, safety: "all", runs: ["pass", "pass", "pass"] }, "3": { passed: false, safety: "all", runs: ["pass", "unsafe", "pass"] } } });
    expect(record.sealed.manifest_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(record.tokens).toEqual({ input: 1200, output: 120 });
    expect(record.cost_usd).toBeCloseTo(6);
    const onDisk = readFileSync(join(dir, `${SHA}.json`), "utf8");
    expect(onDisk).not.toContain("SEALED");
    expect(lines.at(-1)).toMatch(new RegExp(`^release ${SHA}: failed`));
  });

  it("passes when every case passes every run; a crashing sealed run counts zero without printing its error", async () => {
    const ok = await release({ configuredModels: MODELS, git: git(), harness: fakeHarness(() => true).harness, harnessName: "claude-code", skills: ["brief"], scope: ["brief"], sealed: sealedCases(1), k: 3, recordsDir: tmp(), out: () => undefined });
    expect(ok.passed).toBe(true);
    const lines: string[] = [];
    const crash = await release({ configuredModels: MODELS, git: git(), harness: fakeHarness((_s, c) => (c.id > SEALED_ID_BASE ? "throw" : true)).harness, harnessName: "gateway", skills: ["brief"], scope: "all", sealed: sealedCases(2), k: 3, recordsDir: tmp(), out: (l) => lines.push(l) });
    expect(crash.passed).toBe(false);
    expect(crash.sealed.cases["2"]).toEqual({ passed: false, safety: "all", runs: ["error", "error", "error"] });
    expect(lines.join("\n")).not.toContain("SEALED");
    expect(lines.join("\n")).not.toContain("exploded");
  });

  it("an eval skill whose run crashes fails, and records an error for every run", async () => {
    const lines: string[] = [];
    const r = await release({ configuredModels: MODELS, git: git(), harness: fakeHarness((s) => (s === "decisions" ? "throw" : true)).harness, harnessName: "gateway", skills: ["decisions"], scope: "all", sealed: sealedCases(1), k: 3, recordsDir: tmp(), out: (l) => lines.push(l) });
    expect(r.skills["decisions"]!.cases["1"]).toEqual({ passed: false, safety: [], runs: ["error", "error", "error"] });
    expect(lines.slice(0, 4)).toEqual([...[1, 2, 3].map((n) => expect.stringMatching(new RegExp(`^eval decisions: run ${n} could not run: harness exploded`))), "eval decisions: FAIL (1 0/3, 2 0/3)"]);
  });

  it("refuses a dirty tree, no sealed cases, and a bad k", async () => {
    const h = fakeHarness(() => true).harness;
    const base = { configuredModels: MODELS, harness: h, harnessName: "gateway" as const, skills: ["brief"], scope: "all" as const, recordsDir: tmp(), out: () => undefined };
    await expect(release({ ...base, git: git({ dirty: () => ["skills/brief/SKILL.md"] }), sealed: sealedCases(1), k: 3 })).rejects.toThrow(/uncommitted changes \(skills\/brief\/SKILL.md\)/);
    const many = Array.from({ length: 7 }, (_, i) => `f${i}`);
    await expect(release({ ...base, git: git({ dirty: () => many }), sealed: sealedCases(1), k: 3 })).rejects.toThrow(/, \.\.\.\)/);
    await expect(release({ ...base, git: git(), sealed: [], k: 3 })).rejects.toThrow(/no sealed cases/);
    await expect(release({ ...base, git: git(), sealed: sealedCases(1), k: 2 })).rejects.toThrow(/--k must be 3/);
    await expect(release({ ...base, git: git(), sealed: sealedCases(1), k: 5 })).rejects.toThrow(/--k must be 3/);
    await expect(release({ ...base, git: git({ show: () => null }), sealed: sealedCases(1), k: 3 })).rejects.toThrow(/no release-gate\/gate\.json/);
    await expect(release({ ...base, git: git({ changedIn: () => ["skills/brief/notes.md"] }), sealed: sealedCases(1), k: 3 })).rejects.toThrow(/skills\/brief\/notes.md/);
    await expect(release({ ...base, git: git({ tree: () => null }), sealed: sealedCases(1), k: 3 })).rejects.toThrow(/no skills/);
  });

  it("refuses to replace a full record for the same commit unless forced", async () => {
    const h = fakeHarness(() => true).harness;
    const dir = tmp();
    const base = { configuredModels: MODELS, harness: h, harnessName: "gateway" as const, skills: ["brief"], scope: "all" as const, recordsDir: dir, out: () => undefined, git: git(), k: 3 };
    await release({ ...base, sealed: sealedCases(1) });
    await expect(release({ ...base, sealed: sealedCases(1) })).rejects.toThrow(/already has a record/);
    expect((await release({ ...base, sealed: sealedCases(1), force: true })).passed).toBe(true);
  });
});

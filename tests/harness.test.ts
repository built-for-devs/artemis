import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { receiptOf, type EvalRecord, type Options } from "../scripts/claude-code-eval/run.ts";
import { addReceipts, casePassed, emptyReceipt } from "../src/eval/index.ts";
import { claudeCodeHarness } from "../src/harness.ts";
import { realGit } from "../src/release/git.ts";

const { runCases } = vi.hoisted(() => ({ runCases: vi.fn(async (skill: string, cases: { id: number; assertions: string[] }[], _opts: Options, onRecord: (r: EvalRecord) => void): Promise<EvalRecord[]> => {
  const records = cases.map((c, i): EvalRecord => ({
    skill,
    id: c.id,
    prompt: "p",
    status: i === 0 ? "graded" : "error",
    fixture: { overlay: false, synth: false, treg: false },
    ...(i === 0 ? {} : { error: "run produced no result" }),
    costUsd: 0.5,
    inputTokens: 10,
    outputTokens: 2,
    models: ["claude-sonnet-5-5"],
    durationMs: 1,
    finalText: "",
    quiverCalls: [],
    otherToolUses: [],
    results: c.assertions.map((a) => ({ assertion: a, pass: i === 0, reason: "r" })),
  }));
  records.forEach(onRecord);
  return records;
}) }));

vi.mock("../scripts/claude-code-eval/run.ts", async (orig) => ({ ...(await orig<object>()), runCases }));

describe("Claude Code harness", () => {
  it("runs the skill's own evals with the read-only synth cache and sums the receipt", async () => {
    const lines: string[] = [];
    const run = await claudeCodeHarness({ model: "claude-sonnet-5-5", graderModel: "claude-haiku-5-5", maxTurns: 5, concurrency: 2, print: (l) => lines.push(l) })("brief");
    const opts = runCases.mock.calls.at(-1)![2];
    expect(opts).toMatchObject({ synth: "cache", model: "claude-sonnet-5-5", graderModel: "claude-haiku-5-5", maxTurns: 5, concurrency: 2 });
    expect(run.cases.length).toBeGreaterThanOrEqual(3);
    expect(casePassed(run.cases[0]!)).toBe(true);
    expect(run.cases[1]!.error).toBe("run produced no result");
    expect(run.receipt).toEqual({ models: ["claude-sonnet-5-5"], inputTokens: 10 * run.cases.length, outputTokens: 2 * run.cases.length, costUsd: 0.5 * run.cases.length });
    expect(lines[0]).toBe("PASS brief eval 1");
    expect(lines.some((l) => l.startsWith("FAIL brief eval 2 error:"))).toBe(true);
  });

  it("runs sealed cases with synth off and prints nothing without a printer", async () => {
    const run = await claudeCodeHarness({ fixtureDir: "/tmp/fixtures" })("brief", [{ id: 100001, prompt: "s", expected_output: "", assertions: ["a"], files: [] }]);
    expect(runCases.mock.calls.at(-1)![2]).toMatchObject({ synth: "off", fixtureDir: "/tmp/fixtures" });
    expect(run.cases).toEqual([{ id: 100001, results: [{ assertion: "a", pass: true, reason: "r" }], receipt: { models: ["claude-sonnet-5-5"], inputTokens: 10, outputTokens: 2, costUsd: 0.5 } }]);
  });

  it("reads tokens and models from a result event", () => {
    expect(receiptOf(null)).toEqual({});
    expect(receiptOf({ usage: { input_tokens: 5, cache_read_input_tokens: 7, output_tokens: 3 }, modelUsage: { b: {}, a: {} } })).toEqual({ inputTokens: 12, outputTokens: 3, models: ["a", "b"] });
    expect(receiptOf({})).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it("adds receipts", () => {
    expect(addReceipts(emptyReceipt(), { models: ["b", "a"], inputTokens: 1, outputTokens: 2, costUsd: 3 })).toEqual({ models: ["a", "b"], inputTokens: 1, outputTokens: 2, costUsd: 3 });
  });
});

describe("git", () => {
  it("reads HEAD, the repo root and dirty paths outside releases/", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "artemis-git-")));
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir });
    git("init", "-q");
    git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
    const g = realGit(dir);
    expect(g.head()).toMatch(/^[0-9a-f]{40}$/);
    expect(g.root()).toBe(dir);
    expect(g.dirty()).toEqual([]);
    mkdirSync(join(dir, "releases"));
    writeFileSync(join(dir, "releases", "x.json"), "{}");
    expect(g.dirty()).toEqual([]);
    writeFileSync(join(dir, "a.txt"), "a");
    expect(g.dirty()).toEqual(["a.txt"]);
  });
});

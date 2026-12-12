// What a run tries again and what it never does. Fake `claude` output only; nothing is spawned.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaudeRun } from "../scripts/claude-code-eval/claude-cli.ts";
import type { Retry } from "../scripts/claude-code-eval/retry.ts";
import { isUsageLimit } from "../src/errors.ts";
import { emptyWorkspace } from "../src/eval/fake-quiver-workspace.ts";

interface Call { args: string[]; stdin?: string; cwd: string }
const fake = vi.hoisted(() => ({ sessions: [] as unknown[], grades: [] as unknown[], calls: [] as unknown[], pauses: [] as number[] }));
const isGrader = (o: Call): boolean => o.args.includes("--json-schema");
vi.mock("../scripts/claude-code-eval/claude-cli.ts", async (orig) => ({
  ...(await orig<object>()),
  // Each list is used in order, its last entry again and again.
  runClaude: async (o: Call) => {
    fake.calls.push(o);
    const list = isGrader(o) ? fake.grades : fake.sessions;
    const run = list.length > 1 ? list.shift() : list[0];
    if (run instanceof Error) throw run;
    return run;
  },
}));
vi.mock("../scripts/claude-code-eval/retry.ts", async (orig) => ({ ...(await orig<object>()), pause: async (n: number) => void fake.pauses.push(n) }));

const { hitUsageLimit, transientFailure } = await import("../scripts/claude-code-eval/claude-cli.ts");
const { retryLine } = await import("../scripts/claude-code-eval/retry.ts");
const { defaultOptions, runCases, runEval } = await import("../scripts/claude-code-eval/run.ts");
const { claudeCodeHarness } = await import("../src/harness.ts");
const { limiter } = await import("../src/util/limiter.ts");

const said = (event: object, over: Partial<ClaudeRun> = {}): ClaudeRun => ({ stdout: JSON.stringify({ type: "result", ...event }), stderr: "", code: 0, timedOut: false, ...over });
const ANSWER = said({ subtype: "success", is_error: false, result: "done", total_cost_usd: 1, usage: { input_tokens: 10, output_tokens: 1 } });
const DIED: ClaudeRun = { stdout: "", stderr: "segfault", code: 139, timedOut: false };
const apiError = (status: number | null, result: string): ClaudeRun => said({ subtype: "success", is_error: true, api_error_status: status, result, total_cost_usd: 0.5 }, { code: 1 });
const OVERLOADED = apiError(529, "API Error: 529 Overloaded");
const BRIEF = apiError(429, "API Error: Server is temporarily limiting requests (not your usage limit) · Rate limited");
const UNCLEAR = apiError(429, "API Error: Request rejected (429)");
const PLAN = apiError(429, "You've hit your session limit · resets 3pm");
const grade = (pass: boolean, over: Partial<ClaudeRun> = {}): ClaudeRun => said({ subtype: "success", is_error: false, structured_output: { results: [{ assertion: "a", pass, reason: "r" }] } }, over);

const CASE = { id: 7, prompt: "PROMPT", expected_output: "", assertions: ["a"], files: [] } as never;
const PREP = { workspace: emptyWorkspace(), prompt: "PROMPT", treg: false, sources: [], overlay: false, synth: null } as never;
const lines: Retry[] = [];
const run = (over: object = {}) => runEval("brief", CASE, defaultOptions({ onRetry: (r) => void lines.push(r), ...over }), PREP);
const calls = (grader: boolean): Call[] => (fake.calls as Call[]).filter((c) => isGrader(c) === grader);

beforeEach(() => {
  fake.calls = [];
  fake.pauses = [];
  fake.sessions = [ANSWER];
  fake.grades = [grade(true)];
  lines.length = 0;
});

describe("retrying the run", () => {
  it.each([["a process that died", DIED], ["a spawn that failed", new Error("spawn EAGAIN")], ["an overloaded API", OVERLOADED], ["a login the API refused", apiError(401, "Failed to authenticate")], ["a lost connection", apiError(null, "API Error: Connection error.")], ["a brief API limit", BRIEF]])("runs the case again in a fresh folder after %s", async (_name, failure) => {
    fake.sessions = [failure, failure, ANSWER];
    const r = await run();
    expect([r.status, r.retries, r.gradeRetries]).toEqual(["graded", 2, undefined]);
    expect(new Set(calls(false).map((c) => c.cwd)).size).toBe(3);
    expect(new Set(calls(false).map((c) => c.stdin))).toEqual(new Set(["PROMPT"]));
    expect(calls(true)).toHaveLength(1);
    expect(fake.pauses).toEqual([1, 2]);
    expect(lines.map((l) => [l.what, l.retry])).toEqual([["run", 1], ["run", 2]]);
  });

  it("runs the case again when a server it needs was not connected at the start, whatever the model answered", async () => {
    const started = (status: string): ClaudeRun => ({ ...ANSWER, stdout: `${JSON.stringify({ type: "system", subtype: "init", mcp_servers: [{ name: "quiver", status }] })}\n${ANSWER.stdout}` });
    fake.sessions = [started("failed"), started("pending"), started("connected")];
    const r = await run();
    expect([r.status, r.retries, r.costUsd, calls(true).length]).toEqual(["graded", 2, 3, 1]);
    expect(lines[0]?.why).toContain("quiver");

    fake.calls = [];
    fake.sessions = [started("failed")];
    expect(await run()).toMatchObject({ status: "error", unfinished: true, retries: 2, error: expect.stringContaining("quiver") });
    expect(calls(true)).toHaveLength(0);
  });

  it("gives up after 2 more tries, records the error and does not grade it", async () => {
    for (const failure of [DIED, OVERLOADED, BRIEF]) {
      fake.calls = [];
      fake.sessions = [failure];
      const r = await run();
      expect([r.status, r.retries, calls(false).length, calls(true).length]).toEqual(["error", 2, 3, 0]);
      expect(r.unfinished).toBe(true);
    }
  });

  it("adds what the thrown-away tries cost", async () => {
    fake.sessions = [OVERLOADED, ANSWER];
    expect(await run()).toMatchObject({ retries: 1, costUsd: 1.5, inputTokens: 10 });
  });

  it("never runs again after a result from the model, or after our own timeout", async () => {
    const failing = grade(false);
    const cases: [ClaudeRun, string][] = [
      [ANSWER, "graded"],
      [said({ subtype: "error_max_turns", is_error: true }, { code: 1 }), "graded"],
      [said({ subtype: "success", is_error: false, result: "API Error: 529 Overloaded" }), "graded"],
      [apiError(400, "API Error: 400 invalid_request_error"), "graded"],
      [{ stdout: "", stderr: "", code: null, timedOut: true }, "error"],
    ];
    for (const [session, status] of cases) {
      fake.calls = [];
      fake.sessions = [session];
      fake.grades = [failing];
      const r = await run();
      expect([r.status, r.retries, r.unfinished, calls(false).length], session.stdout).toEqual([status, undefined, undefined, 1]);
      expect(r.results[0]!.pass).toBe(false);
    }
    expect(lines).toEqual([]);
  });
});

describe("retrying the grading", () => {
  it.each([["failed", { ...DIED, code: 1 }], ["timed out", { ...DIED, code: null, timedOut: true }], ["does not parse", said({ is_error: false, result: "no json here" })], ["hit a brief limit", BRIEF]])("asks again on the same transcript when the grader %s", async (_name, failure) => {
    fake.grades = [failure, failure, grade(true)];
    const r = await run();
    expect([r.status, r.gradeRetries, r.retries, r.results[0]!.pass]).toEqual(["graded", 2, undefined, true]);
    expect(calls(false)).toHaveLength(1);
    expect(calls(true)).toHaveLength(3);
    expect(new Set(calls(true).map((c) => c.stdin)).size).toBe(1);
    expect(lines.map((l) => [l.what, l.retry])).toEqual([["grading", 1], ["grading", 2]]);
  });

  it("gives up after 2 more tries and records the error", async () => {
    fake.grades = [DIED];
    expect(await run()).toMatchObject({ status: "error", gradeRetries: 2, unfinished: true });
    expect(calls(true)).toHaveLength(3);
  });

  const MAX_TURNS = said({ subtype: "error_max_turns", is_error: true }, { code: 1 });
  const LATE = { ...ANSWER, code: null, timedOut: true };

  it.each([["the turn limit", MAX_TURNS], ["our own timeout", LATE]])("a run that reached %s stays a failure when the grader gives no grade", async (_name, session) => {
    fake.sessions = [session];
    fake.grades = [DIED];
    const r = await run();
    expect([r.status, r.gradeRetries, r.unfinished, r.results[0]!.pass]).toEqual(["error", 2, undefined, false]);
    expect(r.error).toMatch(/could not be graded/);
    expect(calls(false)).toHaveLength(1);
  });

  it("a plan limit in its grading keeps that failure and still stops the rest", async () => {
    const slots = limiter(1);
    fake.sessions = [MAX_TURNS];
    fake.grades = [PLAN];
    const r = await run({ limiter: slots });
    expect([r.status, r.unfinished]).toEqual(["error", undefined]);
    expect(() => slots.check()).toThrow(/usage limit/);
  });

  it("never asks for a completed grade again, also when the grader then exits badly", async () => {
    for (const done of [grade(false), grade(false, { code: 1 }), grade(false, { code: null, timedOut: true }), said({ is_error: false, structured_output: { results: [] } })]) {
      fake.calls = [];
      fake.grades = [done, grade(true)];
      const r = await run();
      expect([r.status, r.gradeRetries, r.results[0]!.pass, calls(true).length]).toEqual(["graded", undefined, false, 1]);
    }
  });
});

describe("a plan limit", () => {
  it("is told from a brief one, and an unclear 429 counts as the plan's", () => {
    expect([BRIEF, OVERLOADED, UNCLEAR, PLAN].map(hitUsageLimit)).toEqual([false, false, true, true]);
    expect([BRIEF, OVERLOADED, UNCLEAR, PLAN].map((r) => transientFailure(r) !== null)).toEqual([true, true, false, false]);
    const rejected = `${JSON.stringify({ type: "rate_limit_event", rate_limit_info: { status: "rejected" } })}\n`;
    expect(hitUsageLimit({ ...BRIEF, stdout: rejected + BRIEF.stdout })).toBe(true);
  });

  it.each([["run", "sessions", PLAN], ["run", "sessions", UNCLEAR], ["grading", "grades", PLAN], ["grading", "grades", UNCLEAR]] as const)("in the %s stops at once, with no retry", async (_what, list, failure) => {
    fake[list] = [failure];
    expect(isUsageLimit(await run().catch((e: unknown) => e))).toBe(true);
    expect(fake.calls).toHaveLength(list === "sessions" ? 1 : 2);
    expect(lines).toEqual([]);
  });

  it("starts no retry after something else stopped the release", async () => {
    const slots = limiter(1);
    fake.sessions = [DIED];
    await expect(run({ limiter: slots, onRetry: () => slots.stop(new Error("stopped")) })).rejects.toThrow("stopped");
    expect(calls(false)).toHaveLength(1);
  });
});

describe("the retry line", () => {
  it("names the case and a fixed reason", () => {
    expect(retryLine({ skill: "brief", id: 3, what: "run", retry: 1, why: "the process ended without a result" })).toBe("retrying the run of brief eval 3 (1 of 2): the process ended without a result");
  });

  it("shows a sealed case by its number only", async () => {
    const out: string[] = [];
    const sealed = [{ id: 1_000_004, prompt: "SECRET", expected_output: "", assertions: ["SECRET a"], files: [] }] as never;
    fake.sessions = [{ ...DIED, stderr: "SECRET" }, ANSWER];
    await claudeCodeHarness({ onRetry: (l) => void out.push(l) })("brief", sealed);
    expect(out).toEqual([expect.stringMatching(/^retrying the run of sealed \d+ \(1 of 2\): the process ended without a result$/)]);
    expect(out.join()).not.toMatch(/SECRET|brief/);
  });
});

it("a `before` that refuses starts no case", async () => {
  const { TreeChangedError } = await import("../src/errors.ts");
  await expect(runCases("brief", [CASE, CASE], defaultOptions({ before: async () => { throw new TreeChangedError("moved"); } }))).rejects.toThrow("moved");
  expect(fake.calls).toEqual([]);
});

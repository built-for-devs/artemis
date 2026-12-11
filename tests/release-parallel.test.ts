// A release runs its skills and passes at once under one limit, gives the same record whatever
// ends first, and stops on a Claude plan limit. Fake `claude` output only; nothing is spawned.
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaudeRun } from "../scripts/claude-code-eval/claude-cli.ts";
import { UsageLimitError } from "../src/errors.ts";
import type { Harness } from "../src/harness.ts";
import { fileJournal, JOURNAL_FILE } from "../src/release/journal.ts";
import { release, type ReleaseOptions } from "../src/release/run.ts";
import type { SealedCase } from "../src/release/sealed.ts";
import { allDone, limiter } from "../src/util/limiter.ts";
import { fixedNow } from "./helpers.ts";
import { GATED_FILES, makeRepo, stubFingerprinter } from "./release-repo.ts";

type Fake = (o: { args: string[]; stdin?: string; cwd: string }) => Promise<ClaudeRun>;
const cli = vi.hoisted(() => ({ run: undefined as unknown }));
vi.mock("../scripts/claude-code-eval/claude-cli.ts", async (orig) => ({ ...(await orig<object>()), runClaude: (o: Parameters<Fake>[0]) => (cli.run as Fake)(o) }));

vi.mock("../scripts/claude-code-eval/retry.ts", async (orig) => ({ ...(await orig<object>()), pause: async () => undefined }));

const { hitUsageLimit } = await import("../scripts/claude-code-eval/claude-cli.ts");
const { claudeCodeHarness } = await import("../src/harness.ts");

const LIMIT = "You've hit your session limit \u00b7 resets 3pm (America/Chicago)";
const said = (...events: unknown[]): ClaudeRun => ({ stdout: events.map((e) => JSON.stringify(e)).join("\n"), stderr: "", code: 0, timedOut: false });
const answer = (result: string): ClaudeRun => said({ type: "result", subtype: "success", is_error: false, result, usage: { input_tokens: 1, output_tokens: 1 }, total_cost_usd: 0.01 });
const limited = (): ClaudeRun => ({ ...said({ type: "result", subtype: "success", is_error: true, api_error_status: 429, result: LIMIT }), code: 1 });
const isGrader = (o: { args: string[] }): boolean => o.args.includes("--json-schema");
/** Every assertion of the grading prompt passes. */
const graded = (stdin = ""): ClaudeRun => {
  const list = /## Assertions\n([\s\S]*?)\n\n## /.exec(stdin)![1]!.split("\n").map((l) => l.replace(/^\d+\. /, ""));
  return said({ type: "result", subtype: "success", is_error: false, structured_output: { results: list.map((assertion) => ({ assertion, pass: true, reason: "ok" })) } });
};
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

describe("the limiter", () => {
  it("holds the cap, keeps the order, frees slots on failure and refuses waiting work once stopped", async () => {
    const slots = limiter(2);
    const started: number[] = [];
    let active = 0;
    let most = 0;
    const job = (i: number) => slots.run(async () => {
      started.push(i);
      most = Math.max(most, (active += 1));
      await wait(2);
      active -= 1;
      if (i === 1) throw new Error("one fails");
      if (i === 4) slots.stop(new Error("stopped"));
      return i;
    });
    const res = await Promise.allSettled(Array.from({ length: 9 }, (_, i) => job(i)));
    expect(most).toBe(2);
    expect(started).toEqual(started.toSorted((a, b) => a - b));
    expect(res[0]).toEqual({ status: "fulfilled", value: 0 });
    expect(String((res[8] as PromiseRejectedResult).reason)).toBe("Error: stopped");
    expect(started).not.toContain(8);
    expect(() => limiter(0)).toThrow(/1 or more/);
  });

  it("allDone waits for everything before it fails", async () => {
    let ended = false;
    await expect(allDone([Promise.reject(new Error("early")), wait(5).then(() => void (ended = true)), Promise.reject(new Error("limit"))], (e) => String(e).includes("limit"))).rejects.toThrow("limit");
    expect(ended).toBe(true);
  });
});

describe("usage limit detection", () => {
  it("reads the CLI's error status and text", () => {
    const error = (over: object): ClaudeRun => said({ type: "result", subtype: "success", is_error: true, ...over });
    for (const text of [LIMIT, "You've hit your weekly limit \u00b7 resets Mon", "You've hit your limit", "You've hit your Opus limit", "Claude AI usage limit reached|1765400000", "You're out of extra usage \u00b7 resets 5pm", 'API Error: 429 {"error":{"type":"rate_limit_error"}}']) expect(hitUsageLimit(error({ result: text })), text).toBe(true);
    expect(hitUsageLimit(error({ api_error_status: 429, result: "x" }))).toBe(true);
    expect(hitUsageLimit(error({ subtype: "error_during_execution", errors: [LIMIT] }))).toBe(true);
    expect(hitUsageLimit(said({ type: "assistant", error: "rate_limit", message: { content: [] } }, { type: "result", is_error: true, result: "x" }))).toBe(true);
    expect(hitUsageLimit(said({ type: "rate_limit_event", rate_limit_info: { status: "rejected" } }))).toBe(true);
    expect(hitUsageLimit({ stdout: "", stderr: "Claude AI usage limit reached", code: 1, timedOut: false })).toBe(true);
  });

  it("ignores what a skill wrote, and other errors", () => {
    expect(hitUsageLimit(answer(`Draft: ${LIMIT}. Claude AI usage limit reached.`))).toBe(false);
    // A limit some paid overage covered: the run still ended well.
    expect(hitUsageLimit(said({ type: "rate_limit_event", rate_limit_info: { status: "rejected" } }, { type: "result", is_error: false, result: "done" }))).toBe(false);
    const wrote = { type: "assistant", message: { content: [{ type: "text", text: LIMIT }] } };
    expect(hitUsageLimit(said(wrote, { type: "result", subtype: "error_max_turns", is_error: true }))).toBe(false);
    expect(hitUsageLimit({ ...said(wrote), code: 1, timedOut: true })).toBe(false);
    expect(hitUsageLimit(said({ type: "result", is_error: true, api_error_status: 500, result: "API Error: 500 Internal server error" }))).toBe(false);
    expect(hitUsageLimit({ stdout: "null\n", stderr: "spawn failed", code: 1, timedOut: false })).toBe(false);
  });
});

const SEALED: SealedCase[] = [1, 2, 3].map((number) => ({ number, skill: ["alpha", "beta", "alpha"][number - 1]!, prompt: `SECRET ${number}`, assertions: ["SECRET a"], expected_output: "" }));
const MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };

function setup() {
  const repo = makeRepo(GATED_FILES);
  const prints = stubFingerprinter(repo)(repo.first);
  if (!prints.ok) throw new Error(prints.reason);
  const dir = join(repo.dir, "releases");
  const lines: string[] = [];
  const run = (harness: Harness, over: Partial<ReleaseOptions> = {}) =>
    release({ git: repo.git, harness, harnessName: "claude-code", skills: ["alpha", "beta", "gamma"], scope: "all", sealed: SEALED, k: 3, recordsDir: dir, out: (l) => lines.push(l), configuredModels: MODELS, fingerprints: prints.skills, probe: prints.probe, journal: fileJournal(repo.git.sharedDir()), now: fixedNow("2026-12-01T10:00:00.000Z"), ...over });
  const harness = (concurrency: number): Harness => claudeCodeHarness({ pluginDir: repo.dir, fixtureDir: join(repo.dir, "fixtures", "workspace"), concurrency });
  const saved = (): string[] => (existsSync(join(repo.git.sharedDir(), JOURNAL_FILE)) ? readFileSync(join(repo.git.sharedDir(), JOURNAL_FILE), "utf8").trim().split("\n") : []);
  return { repo, dir, lines, run, harness, saved };
}
/** alpha has 2 cases, beta 1, gamma 3, plus 3 sealed: 9 cases, 3 runs each. */
const ALL_RUNS = 27;

describe("a parallel release", { timeout: 60_000 }, () => {
  let before: string | undefined;
  beforeEach(() => {
    // A temp folder of its own, so the count of prepared workspaces sees only this test's.
    before = process.env["TMPDIR"];
  });
  afterEach(() => {
    if (before === undefined) delete process.env["TMPDIR"];
    else process.env["TMPDIR"] = before;
  });

  it("never runs or prepares more than --concurrency cases, over all skills and passes, and keeps that many busy", async () => {
    const s = setup();
    const temp = mkdtempSync(join(tmpdir(), "artemis-cap-"));
    process.env["TMPDIR"] = temp;
    let active = 0;
    let sessions = 0;
    const seen: number[] = [];
    const prepared: number[] = [];
    cli.run = (async (o) => {
      seen.push((active += 1));
      prepared.push(readdirSync(temp).filter((f) => f.startsWith("artemis-cc-eval-")).length);
      // Longer than the git check each case waits for in its slot.
      await wait(150);
      active -= 1;
      if (isGrader(o)) return graded(o.stdin);
      sessions += 1;
      return answer("done");
    }) satisfies Fake;
    const record = await s.run(s.harness(5));
    expect(record.passed).toBe(true);
    expect(sessions).toBe(ALL_RUNS);
    // More than any one skill's pass holds (3), so skills and passes do share the slots.
    expect(Math.max(...seen)).toBe(5);
    expect(Math.max(...prepared)).toBeLessThanOrEqual(5);
  });

  it("gives the same record and result lines whatever ends first", async () => {
    /** Fails by skill, case and run number, and costs a different amount each time; `delay` shuffles the endings. */
    const harness = (s: ReturnType<typeof setup>, delay: () => number): Harness => {
      const runs = new Map<string, number>();
      return async (skill, cases) => {
        const key = `${skill}${cases ? ":sealed" : ""}`;
        const run = (runs.get(key) ?? 0) + 1;
        runs.set(key, run);
        await wait(delay());
        const list = cases ?? (JSON.parse(s.repo.git.show(s.repo.first, `skills/${skill}/evals/evals.json`)!) as { evals: { id: number; assertions: string[] }[] }).evals;
        return { cases: list.map((c) => ({ id: c.id, results: c.assertions.map((assertion) => ({ assertion, pass: !(run === 2 && (c.id + skill.length) % 2 === 0), reason: "r" })) })), receipt: { models: [`m${run}`], inputTokens: run, outputTokens: skill.length, costUsd: 0.1 * run + skill.length / 7 } };
      };
    };
    const results = [];
    for (const delay of [() => 0, () => Math.random() * 25, () => Math.random() * 25]) {
      const s = setup();
      const { sha: _s, trees: _t, skill_trees: _k, fingerprints: _f, probe: _p, ...record } = await s.run(harness(s, delay));
      const { [`${s.repo.first}.json`]: text } = Object.fromEntries(readdirSync(s.dir).map((f) => [f, readFileSync(join(s.dir, f), "utf8")]));
      expect(Object.keys((JSON.parse(text!) as { skills: object }).skills)).toEqual(["alpha", "beta", "gamma"]);
      // A failed check is told as it happens, so only the set of those lines is fixed, not their place.
      const live = (l: string): boolean => / run \d failed check /.test(l);
      const failures = s.lines.filter(live).sort();
      expect(failures.length).toBeGreaterThan(0);
      const lines = s.lines.filter((l) => !live(l));
      const blocks = lines.slice(0, -4).join("\n").split(/\n(?=eval )/).sort();
      results.push({ record: JSON.stringify(record), blocks, failures, rest: lines.slice(-4, -1) });
    }
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
    expect(results[0]!.rest).toEqual([expect.stringMatching(/^sealed 1: /), expect.stringMatching(/^sealed 2: /), expect.stringMatching(/^sealed 3: /)]);
  });

  it.each(["session", "grader"])("a usage limit in the %s stops the release: no record, finished passes saved, and the same command finishes it", async (where) => {
    const s = setup();
    let calls = 0;
    let after = 0;
    cli.run = (async (o) => {
      calls += 1;
      const now = calls;
      await wait(2);
      if (now >= 20 && isGrader(o) === (where === "grader")) return limited();
      if (now > 30) after += 1;
      return isGrader(o) ? graded(o.stdin) : answer(`I ${LIMIT}`);
    }) satisfies Fake;
    const stop = await s.run(s.harness(3)).then(() => null, (e: unknown) => e);
    expect(stop).toBeInstanceOf(UsageLimitError);
    expect(String(stop)).toMatch(/run the same command again after the limit resets/);
    expect(after).toBe(0);
    expect(calls).toBeLessThan(30);
    expect(existsSync(s.dir)).toBe(false);
    expect(s.lines.join("\n") + String(stop)).not.toMatch(/SECRET|3pm/);
    expect(s.lines.filter((l) => l.includes("usage limit"))).toHaveLength(1);
    const saved = s.saved();
    expect(saved.length).toBeGreaterThan(0);
    expect(saved.length).toBeLessThan(15);
    expect(saved.join("\n")).not.toContain("error");

    const prompts: string[] = [];
    cli.run = (async (o) => (isGrader(o) ? graded(o.stdin) : (prompts.push(o.stdin!), answer("done")))) satisfies Fake;
    const record = await s.run(s.harness(3));
    expect(record.passed).toBe(true);
    expect(prompts.length).toBeLessThan(ALL_RUNS);
    expect(s.lines.some((l) => l.startsWith("Reused finished runs from this commit: "))).toBe(true);
    // Every case ran to a result once, and was saved once.
    expect(prompts).toHaveLength(ALL_RUNS - saved.length);
    expect(s.saved().filter((l) => l.includes('"key"'))).toHaveLength(ALL_RUNS);
  });

  it("a run that reaches our own timeout is a failed run, and does not stop the others", async () => {
    const s = setup();
    let first = true;
    cli.run = (async (o) => {
      if (isGrader(o)) return graded(o.stdin);
      if (!first) return answer("done");
      first = false;
      return { stdout: "", stderr: "", code: null, timedOut: true };
    }) satisfies Fake;
    const record = await s.run(s.harness(2));
    const runs = Object.values(record.skills).flatMap((k) => Object.values(k.cases).flatMap((c) => c.runs));
    expect(runs.filter((r) => r === "error")).toHaveLength(1);
    expect(runs.filter((r) => r === "+")).toHaveLength(17);
  });

  it.each(["session", "grader"])("a %s that keeps failing stops the release with nothing saved for that case; the graded failures stand", async (where) => {
    const s = setup();
    const sessions: string[] = [];
    let graders = 0;
    // The first two graded cases fail; after them every call of one kind fails.
    cli.run = (async (o) => {
      if (!isGrader(o)) sessions.push(o.stdin!);
      if (graders >= 2 && isGrader(o) === (where === "grader")) return { stdout: "", stderr: "SECRET network down", code: 1, timedOut: false };
      if (!isGrader(o)) return answer("done");
      graders += 1;
      return { ...graded(o.stdin), stdout: graded(o.stdin).stdout.replaceAll('"pass":true', '"pass":false') };
    }) satisfies Fake;
    const err = await s.run(s.harness(1)).then(() => null, (e: unknown) => String(e));
    expect(err).toMatch(/1 case run did not finish.*alpha eval \d run \d.*no record was written.*runs only what is missing/);
    expect(sessions).toHaveLength(where === "session" ? 5 : 3);
    expect(existsSync(s.dir)).toBe(false);
    expect(s.saved()).toHaveLength(2);
    expect(s.saved().join()).not.toContain("error");

    let again = 0;
    cli.run = (async (o) => (isGrader(o) ? graded(o.stdin) : ((again += 1), answer("done")))) satisfies Fake;
    const record = await s.run(s.harness(4));
    expect(again).toBe(ALL_RUNS - 2);
    expect(Object.values(record.skills["alpha"]!.cases).flatMap((c) => c.runs).filter((r) => r === "-")).toHaveLength(2);
  });

  it("stops, saves nothing more and writes no record once the files changed", async () => {
    const s = setup();
    const file = join(s.repo.dir, "skills/alpha/SKILL.md");
    const text = readFileSync(file, "utf8");
    let sessions = 0;
    cli.run = (async (o) => {
      sessions += isGrader(o) ? 0 : 1;
      writeFileSync(file, `${text}edited\n`);
      return isGrader(o) ? graded(o.stdin) : answer("done");
    }) satisfies Fake;
    await expect(s.run(s.harness(4))).rejects.toThrow(/no record was written.*skills\/alpha\/SKILL\.md/);
    // The cases that had a slot end; none of the other 23 starts.
    expect(sessions).toBeLessThanOrEqual(4);
    expect(s.saved()).toEqual([]);
    expect(existsSync(s.dir)).toBe(false);
    expect(s.lines.filter((l) => l.startsWith("Files changed."))).toHaveLength(1);
  });
});

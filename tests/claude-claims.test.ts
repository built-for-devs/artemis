import { describe, expect, it } from "vitest";
import { formatClaims, unreadClaims } from "../scripts/claude-code-eval/claims.ts";
import { buildGradePrompt, GRADER_SYSTEM, type QuiverCall } from "../scripts/claude-code-eval/grade.ts";

const call = (seq: number, tool: string, args: Record<string, unknown>, result: string): QuiverCall => ({ seq, tool, args, ok: true, result });
const run = (calls: QuiverCall[], finalText = "", prompt = "p") => ({ prompt, calls, otherToolUses: [], finalText });
const texts = (input: Parameters<typeof unreadClaims>[0]) => unreadClaims(input).map((c) => c.text);

describe("figures and quotes a run had not read", () => {
  it("lists an invented figure and not one a result, the prompt or a share holds", () => {
    const input = run([call(1, "get_metrics", {}, '{"value":4812,"share":0.384}')], "4,812 signups, 38% organic, $250 spent, 73% up", "We spent 250 dollars");
    expect(texts(input)).toEqual(["73%"]);
  });

  const forms = "$15k in revenue, 2M requests, 10x faster, 37ms at p95, 50-500 people, 22/30 teams, 9 customers, 1950 signups, $1.2 million";
  const listed = ["$15k", "2M", "10x", "37ms", "50-500", "22/30", "9 customers", "1950 signups", "$1.2 million"];

  it("reads suffixes, ranges, fractions, small counts and counts that look like years", () => {
    expect(texts(run([], forms))).toEqual(listed);
  });

  it("finds each of those forms in a source that writes it another way", () => {
    const source = { revenue: 15_000, requests: "2,000,000 requests", speed: "10 times as fast", p95_ms: 37, size: "50 to 500 people", teams: "22 of 30 teams", customers: 9, note: "1,950 signups", arr: 1_204_000 };
    expect(texts(run([call(1, "get_metrics", {}, JSON.stringify(source))], forms))).toEqual([]);
    expect(texts(run([], "9 customers", "We have nine paying customers"))).toEqual([]);
  });

  it("does not take digits in ids, links, dates, times or durations for a figure it read", () => {
    const source = '{"id":"art-38","number_id":41,"run":"9b1c2d3e-4455-4667-8899-123456789012","url":"https://x.dev/42","created_at":"2026-11-28T10:37:43Z","note":"at 10:37 on November 28, for 44 days, see section 45"}';
    expect(texts(run([call(1, "get_artifact", {}, source)], "38%, 41 accounts, 42 accounts, 37%, 28%, 44 accounts, 45 accounts"))).toEqual(["38%", "41", "42", "37%", "28%", "44", "45"]);
  });

  it("matches a figure with its unit: a count does not support a percentage, and a percentage or a fraction does", () => {
    expect(texts(run([], "38% and 41%", "38 accounts"))).toEqual(["38%", "41%"]);
    expect(texts(run([], "38% and 73%", "38.4 percent, and 22 of 30 teams"))).toEqual([]);
    expect(texts(run([call(1, "get_metrics", {}, '{"metric":"open_rate","value":41.2}')], "41%"))).toEqual([]);
  });

  it("leaves out dates, times, durations, the run's own scores and the arguments of a lookup", () => {
    const calls = [call(1, "list_artifacts", { limit: 50, query: "73% churn" }, "[]"), call(2, "save_artifact", { limit: 50, score: { value: 26, max: 30 }, content: "Done" }, "{}")];
    expect(formatClaims(run(calls, "Scored 26/30 (8.7/10) on the rubric. Call on November 28 at 10:37, 30 minutes, after 90 days."))).toBe("(none found)");
    expect(texts(run([call(1, "record_metrics", { rows: [{ metric: "signups", value: 4812 }] }, "{}")]))).toEqual(["4812"]);
  });

  it("finds a figure past the point where the grader's copy is cut, and flags one that is nowhere", () => {
    const calls = [call(1, "list_artifacts", {}, `${"a ".repeat(45_000)}9317 accounts`)];
    const prompt = buildGradePrompt({ evalCase: { id: 1, prompt: "p", expected_output: "", assertions: ["a"], files: [] }, finalText: "9,317 accounts and 6,204 trials", calls, otherToolUses: [], runNote: "ok", cwd: "/tmp", timeoutMs: 1 });
    expect(prompt).toContain("- figure 6,204, first written in the final text");
    expect(prompt).not.toContain("- figure 9,317");
    expect(GRADER_SYSTEM).not.toMatch(/never conclude that something is absent or invented/);
  });

  it("matches a quotation through escapes, markup and an ellipsis, and flags one nobody said", () => {
    const calls = [call(1, "get_research_entry", {}, '{"body":"She said \\"our webhooks\\nfail **silently** at night\\" and left early for the day"}')];
    expect(texts(run(calls, 'She said "our webhooks fail silently ... early for the day".'))).toEqual([]);
    expect(texts(run(calls, 'She said "we would pay double for this".'))).toEqual(['"we would pay double for this"']);
  });

  it("reads single quotes, blockquotes and three-word quotes, and not apostrophes", () => {
    const said = "She said 'we don't trust it', \u2018it wakes me up\u2019 and \"fails every night\".\n\n> Replays took the whole\n> weekend to finish - Ana, staff engineer\n";
    expect(texts(run([], said))).toEqual(['"fails every night"', '"we don\'t trust it"', '"it wakes me up"', '"Replays took the whole weekend to finish"']);
    expect(texts(run([], said, "We don't trust it. It wakes me up. It fails every night. Replays took the whole weekend to finish."))).toEqual([]);
    expect(texts(run([], "The team's webhooks and the customers' own retries don't match"))).toEqual([]);
  });

  it("keeps a figure invented after the run reads its own draft back, and ignores worked examples", () => {
    const calls = [call(1, "save_artifact", { content: "5,511 stars" }, '{"id":"a"}'), call(2, "get_artifact", {}, "5,511 stars")];
    expect(formatClaims(run(calls, "5,511 stars"))).toBe("- figure 5,511, first written in call 1 (save_artifact)");
    const example = { name: "Read", input: '{"file_path":"skills/x/references/example-acme.md"}', ok: true, result: "5,511 stars" };
    expect(texts({ ...run([], "5,511 stars"), otherToolUses: [example] })).toEqual(["5,511"]);
  });

  it("leaves out single digits, years, dates, links and JSON's own quoting", () => {
    expect(formatClaims(run([call(1, "save", { body: '{"a long enough key":"x"}' }, "{}")], "3 posts in 2026, on 2026-11-28, see https://x.dev/a/7731"))).toBe("(none found)");
  });

  it("tells the grader the list is leads and that absence from it proves nothing", () => {
    expect(GRADER_SYSTEM).not.toContain("was read somewhere");
    expect(GRADER_SYSTEM).toContain("Absence from the list proves nothing");
    expect(GRADER_SYSTEM).toContain("a long list is cut");
  });

  it("says how many more there are past the first 60", () => {
    expect(formatClaims(run([], Array.from({ length: 65 }, (_, i) => `${i + 100}`).join(" ")))).toMatch(/- and 5 more, not shown$/);
  });
});

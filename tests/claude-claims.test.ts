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

  it("keeps a figure invented after the run reads its own draft back, and ignores worked examples", () => {
    const calls = [call(1, "save_artifact", { content: "5,511 stars" }, '{"id":"a"}'), call(2, "get_artifact", {}, "5,511 stars")];
    expect(formatClaims(run(calls, "5,511 stars"))).toBe("- figure 5,511, first written in call 1 (save_artifact)");
    const example = { name: "Read", input: '{"file_path":"skills/x/references/example-acme.md"}', ok: true, result: "5,511 stars" };
    expect(texts({ ...run([], "5,511 stars"), otherToolUses: [example] })).toEqual(["5,511"]);
  });

  it("leaves out single digits, years, dates, links and JSON's own quoting", () => {
    expect(formatClaims(run([call(1, "save", { body: '{"a long enough key":"x"}' }, "{}")], "3 posts in 2026, on 2026-11-28, see https://x.dev/a/7731"))).toBe("(none)");
  });

  it("says how many more there are past the first 60", () => {
    expect(formatClaims(run([], Array.from({ length: 65 }, (_, i) => `${i + 100}`).join(" ")))).toMatch(/- and 5 more$/);
  });
});

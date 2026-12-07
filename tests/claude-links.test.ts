import { describe, expect, it } from "vitest";
import { buildGradePrompt, type QuiverCall } from "../scripts/claude-code-eval/grade.ts";
import { formatLinks, linksIn, linkSources } from "../scripts/claude-code-eval/links.ts";

const call = (seq: number, tool: string, args: Record<string, unknown>, result: string): QuiverCall => ({ seq, tool, args, ok: true, result });
const run = (calls: QuiverCall[], finalText = "", prompt = "p") => ({ prompt, calls, otherToolUses: [], finalText });

describe("where a run's links came from", () => {
  it("reads links out of Markdown and JSON text without the punctuation around them", () => {
    expect(linksIn('See [a](https://x.dev/a), https://x.dev/b. "https://x.dev/c"\\nhttps://x.dev/a')).toEqual(["https://x.dev/a", "https://x.dev/b", "https://x.dev/c"]);
  });

  it("names the call, file or prompt a link was read in", () => {
    const input = { ...run([call(1, "list_artifacts", {}, '{"url":"https://q.dev/a1"}'), call(2, "save_artifact", { content: "[A](https://q.dev/a1) https://docs.dev/mcp" }, "{}")], "https://mine.dev", "site: https://mine.dev"), otherToolUses: [{ name: "Read", input: "{}", ok: true, result: "https://docs.dev/mcp" }] };
    expect(linkSources(input)).toEqual([
      { link: "https://q.dev/a1", source: "the result of call 1 (list_artifacts)" },
      { link: "https://docs.dev/mcp", source: "a file the run loaded (Read)" },
      { link: "https://mine.dev", source: "the prompt" },
    ]);
  });

  it("keeps an invented link invented after the run reads its own draft back", () => {
    const made = "https://q.dev/artifacts/made-up";
    const input = run([call(1, "save_artifact", { content: made }, '{"id":"a"}'), call(2, "get_artifact", { artifact_id: "a" }, made)], made);
    expect(linkSources(input)).toEqual([{ link: made, source: null }]);
    expect(formatLinks(input)).toContain("not in the prompt, a loaded file or any earlier result");
  });

  it("does not count a skill's worked example as a source", () => {
    const example = { name: "Read", input: '{"file_path":"/repo/skills/brief/references/example-brackish.md"}', ok: true, result: "https://brackish.dev/post" };
    const method = { ...example, input: '{"file_path":"/repo/skills/brief/references/method.md"}' };
    const input = run([], "https://brackish.dev/post");
    expect(linkSources({ ...input, otherToolUses: [example] })[0]!.source).toBeNull();
    expect(linkSources({ ...input, otherToolUses: [method] })[0]!.source).toBe("a file the run loaded (Read)");
  });

  it("says when the log itself was cut, and shows a source the grader's shortened results hide", () => {
    expect(formatLinks(run([call(1, "x", {}, "abc...(cut: 9 more characters)")], "https://q.dev/z"))).toContain("the kept part of any earlier result");
    const long = `${"a ".repeat(45_000)}https://q.dev/late`;
    const prompt = buildGradePrompt({ evalCase: { id: 1, prompt: "p", expected_output: "", assertions: ["a"], files: [] }, finalText: "https://q.dev/late", calls: [call(1, "list_artifacts", {}, long)], otherToolUses: [], runNote: "ok", cwd: "/tmp", timeoutMs: 1 });
    expect(prompt).toContain("- https://q.dev/late: from the result of call 1 (list_artifacts)");
    expect(formatLinks(run([]))).toBe("(none)");
  });
});

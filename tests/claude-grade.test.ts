import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseStream } from "../scripts/claude-code-eval/claude-cli.ts";
import { buildGradePrompt, GRADER_SYSTEM, MAX_FILES_CHARS, MAX_RESULTS_CHARS, type GradeInput, type QuiverCall } from "../scripts/claude-code-eval/grade.ts";
import { cutText, fitTexts } from "../scripts/claude-code-eval/log-text.ts";
import { runSystemPrompt, withSkillText } from "../scripts/claude-code-eval/run.ts";
import { loadEvalCases } from "../src/eval/index.ts";
import { UNATTENDED_RULE } from "../src/eval/unattended.ts";
import { packageRoot } from "../src/paths.ts";

const call = (seq: number, tool: string, args: Record<string, unknown>, result: string): QuiverCall => ({ seq, tool, args, ok: true, result });
const input = (over: Partial<GradeInput>): GradeInput => ({
  evalCase: { id: 1, prompt: "p", expected_output: "", assertions: ["a"], files: [] },
  finalText: "done", calls: [], otherToolUses: [], runNote: "completed", cwd: "/tmp", timeoutMs: 1, ...over,
});

describe("shortening results", () => {
  it("marks a cut and leaves short text alone", () => {
    expect(cutText("abc", 3)).toBe("abc");
    expect(cutText("abcdef", 2)).toBe("ab...(cut: 4 more characters)");
  });

  it("cuts the longest texts first and keeps the short ones whole", () => {
    const [short, long, longer] = fitTexts(["tiny", "b".repeat(100), "c".repeat(500)], 84);
    expect(short).toBe("tiny");
    expect(long).toBe(`${"b".repeat(40)}...(cut: 60 more characters)`);
    expect(longer).toBe(`${"c".repeat(40)}...(cut: 460 more characters)`);
    expect(fitTexts(["a", "b"], 2)).toEqual(["a", "b"]);
    expect(fitTexts([], 10)).toEqual([]);
  });
});

describe("grader evidence", () => {
  it("keeps every call's name and arguments when the results and arguments pass the budget", () => {
    const content = `${"report ".repeat(3000)}END-OF-REPORT`;
    const calls = [
      ...Array.from({ length: 36 }, (_, i) => call(i + 1, "get_artifact", { artifact_id: `art_${i}` }, "r".repeat(20_000))),
      ...[37, 38, 39, 40].map((seq) => call(seq, "save_artifact", { title: `Report ${seq}`, type: "other", content }, '{"id":"art_11"}')),
    ];
    const prompt = buildGradePrompt(input({ calls }));
    for (let i = 0; i < 36; i++) expect(prompt).toContain(`get_artifact({"artifact_id":"art_${i}"})`);
    for (const seq of [37, 38, 39, 40]) expect(prompt).toContain(`${seq}. save_artifact({"title":"Report ${seq}","type":"other"`);
    expect(prompt.split("END-OF-REPORT")).toHaveLength(5);
    expect(prompt).toContain('-> ok: {"id":"art_11"}');
    expect(prompt.match(/r{100,}/g)!.join("").length).toBeLessThanOrEqual(MAX_RESULTS_CHARS);
  });

  it("shows what the run's file reads returned, within their own budget", () => {
    const uses = [
      { name: "Read", input: '{"file_path":"/p/method.md"}', ok: true, result: "Connector: https://example.com/mcp" },
      { name: "Read", input: '{"file_path":"/p/long.md"}', ok: true, result: "z".repeat(MAX_FILES_CHARS * 2) },
      { name: "Read", input: '{"file_path":"/p/none.md"}', ok: false, result: "File does not exist." },
    ];
    const prompt = buildGradePrompt(input({ otherToolUses: uses }));
    expect(prompt).toContain('- Read {"file_path":"/p/method.md"} -> ok: Connector: https://example.com/mcp');
    expect(prompt).toContain('- Read {"file_path":"/p/none.md"} -> ERROR: File does not exist.');
    expect(prompt.match(/z{100,}/g)!.join("").length).toBeLessThanOrEqual(MAX_FILES_CHARS);
  });
});

describe("parseStream", () => {
  it("pairs each Skill and Read call with its result and leaves logged MCP calls to the call log", () => {
    const use = (id: string, name: string, args: object) => ({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input: args }] } });
    const result = (id: string, content: unknown, is_error?: boolean) => ({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content, ...(is_error ? { is_error } : {}) }] } });
    const path = `/p/${"d".repeat(400)}.md`;
    const events = [
      use("1", "Read", { file_path: path }), result("1", "file text"),
      use("2", "Read", { file_path: "/x" }), result("2", [{ type: "text", text: "denied" }], true),
      use("3", "mcp__quiver__get_context", {}), use("4", "mcp__analytics__funnel", {}), use("5", "mcp__search-console__get_pages", {}),
      { type: "user", message: { content: "plain text" } },
      use("6", "Skill", { skill: "artemis:brief" }),
      { type: "result", result: "final" },
    ];
    const out = parseStream(["not json", ...events.map((e) => JSON.stringify(e))].join("\n"));
    expect(out.finalText).toBe("final");
    expect(out.otherToolUses).toEqual([
      { name: "Read", input: JSON.stringify({ file_path: path }), ok: true, result: "file text" },
      { name: "Read", input: '{"file_path":"/x"}', ok: false, result: "denied" },
      { name: "Skill", input: '{"skill":"artemis:brief"}' },
    ]);
  });
});

describe("withSkillText", () => {
  it("shows the SKILL.md a Skill call loaded, and reads nothing outside the skills folder", () => {
    const dir = mkdtempSync(join(tmpdir(), "artemis-skill-text-"));
    mkdirSync(join(dir, "skills", "demo"), { recursive: true });
    writeFileSync(join(dir, "skills", "demo", "SKILL.md"), "demo method");
    writeFileSync(join(dir, "SKILL.md"), "outside");
    const skill = (name: string, ok = true) => ({ name: "Skill", input: JSON.stringify({ skill: name }), ok, result: "Launching skill" });
    const texts = withSkillText([skill("artemis:demo"), skill("demo"), skill("artemis:.."), skill("artemis:missing"), skill("artemis:demo", false)], dir).map((u) => u.result);
    expect(texts).toEqual(["demo method", "demo method", "Launching skill", "Launching skill", "Launching skill"]);
  });
});

describe("the unattended rule", () => {
  const root = packageRoot();

  it("reaches the run and the grader in the same words", () => {
    expect(runSystemPrompt("brief", false)).toContain(UNATTENDED_RULE);
    expect(GRADER_SYSTEM).toContain(UNATTENDED_RULE);
    expect(UNATTENDED_RULE).toContain("Create no decision for an assumption.");
  });

  it("is what the conventions say, with the approval gates kept", () => {
    const section = /## 11a\. Unattended runs\n([\s\S]*?)\n## 11b/.exec(readFileSync(join(root, "skills/conventions/SKILL.md"), "utf8"))![1]!;
    expect(section).toContain("Create no decision for an assumption");
    expect(section).toContain("Never spend, publish, send or delete without approval");
    expect(section).toContain("Never accept or apply a context proposal at all");
    expect(UNATTENDED_RULE).toContain("Never accept or apply a context proposal");
    expect(section).not.toMatch(/decision per assumption/);
  });

  it("gives research-ingest case 1 a transcript to ingest", () => {
    const c = loadEvalCases(join(root, "skills/research-ingest")).find((x) => x.id === 1)!;
    expect(c.prompt).not.toContain("[transcript pasted]");
    expect(c.prompt).toContain("we find out from the partner, not from us");
  });
});

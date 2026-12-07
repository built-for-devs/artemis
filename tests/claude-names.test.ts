import { describe, expect, it } from "vitest";
import { buildGradePrompt, type QuiverCall } from "../scripts/claude-code-eval/grade.ts";
import { formatIds, formatSkillNames, idSources } from "../scripts/claude-code-eval/names.ts";

const call = (seq: number, tool: string, args: Record<string, unknown>, result: string): QuiverCall => ({ seq, tool, args, ok: true, result });
const run = (calls: QuiverCall[], finalText = "", prompt = "p") => ({ prompt, calls, otherToolUses: [], finalText });
const list = call(1, "list_artifacts", {}, '[{"id":"art_205"},{"id":"art_rubric_demo-script","url":"https://q.dev/artifacts/art_rubric_demo-script"}]');

describe("where a run's Quiver ids came from", () => {
  it("names the call an id was returned by, and says when an id was returned by none", () => {
    const input = run([list], "Read art_205, art_rubric_demo-script and art_999.");
    expect(formatIds(input)).toBe("- art_205, art_rubric_demo-script: from the result of call 1 (list_artifacts)\n- art_999: not found in the prompt, a loaded file or any earlier result");
  });

  it("does not take a field name, an event or a tool for an id, and reads ids from the prompt", () => {
    expect([...idSources(run([list], "page_property, user_signed_up, save_artifact(x), art_7", "Update art_7"))]).toEqual([["art_7", "the prompt"]]);
  });

  it("keeps an invented id invented after the run reads its own draft back", () => {
    const input = run([list, call(2, "save_artifact", { content: "See\nart_404" }, '{"id":"art_1"}'), call(3, "get_artifact", {}, "See art_404")], "art_404 and art_1");
    expect([...idSources(input)]).toEqual([["art_404", null], ["art_1", "the result of call 2 (save_artifact)"]]);
  });
});

describe("the Artemis skills a run named", () => {
  it("says which are in the catalog", () => {
    const input = run([call(1, "save_artifact", { content: "Run `/artemis:docs-audit`", skill_used: "artemis:teammate-onboarding" }, "{}")], "Then /artemis:make-coffee.");
    expect(formatSkillNames(input)).toBe("- In the catalog, so each is a real skill and command: docs-audit, teammate-onboarding\n- Not in the catalog (an agent job can still have the name): make-coffee");
  });

  it("reaches the grader past a cut result", () => {
    const calls = [call(1, "list_artifacts", {}, `${"a ".repeat(45_000)}"id":"art_rubric_demo-script"`)];
    const prompt = buildGradePrompt({ evalCase: { id: 1, prompt: "p", expected_output: "", assertions: ["a"], files: [] }, finalText: "art_rubric_demo-script, /artemis:demo-script", calls, otherToolUses: [], runNote: "ok", cwd: "/tmp", timeoutMs: 1 });
    expect(prompt).toContain("- art_rubric_demo-script: from the result of call 1 (list_artifacts)");
    expect(prompt).toContain("real skill and command: demo-script");
  });
});

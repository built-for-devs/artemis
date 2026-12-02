import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { artifactCalls, EXTRA_TITLE_PREFIXES, outputSection, outputTypeProblems, templateTitlePrefix, titlePrefixesFor } from "../scripts/output-type-rule.ts";

const TWO = ["page", "audit"] as const;

function skill(output: string, method = ""): string {
  return `# Skill\n\n## Method\n\n${method}\n\n## Output\n\n${output}\n\n## Pitfalls\n\n- none\n`;
}

describe("output-type rule", () => {
  it("passes a multi-type skill whose every save and update names a declared output_type", () => {
    const body = skill(
      '- **Becomes.** The page: `save_artifact(type: "other", title: "Page (draft)", output_type: "page")`. The audit: `save_artifact(type: "other", output_type: "audit")`. A rerun uses `update_artifact`, for the page with `output_type: "page"` and for the audit with `output_type: "audit"`.'
    );
    expect(outputTypeProblems(body, TWO)).toEqual([]);
  });

  it("fails a multi-type skill whose save_artifact call names no output_type", () => {
    const body = skill('- **Becomes.** `save_artifact(type: "other", title: "Page")`.');
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types, and a save_artifact call passes no output_type"]);
  });

  it("fails a multi-type skill whose bare update_artifact mention names no output_type", () => {
    const body = skill('- **Becomes.** `save_artifact(type: "other", output_type: "page")`. A same-day rerun uses `update_artifact`.');
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types, and a update_artifact call passes no output_type"]);
  });

  it("fails an output_type the skill does not declare", () => {
    const body = skill('- **Becomes.** `save_artifact(type: "other", output_type: "page-data")`.');
    expect(outputTypeProblems(body, TWO)).toEqual(['save_artifact passes output_type "page-data", which artemis-output-type does not declare']);
  });

  it("fails an undeclared type among several named on one update_artifact mention", () => {
    const body = skill('- A rerun uses `update_artifact`, for the page with `output_type: "page"` and for the data with `output_type: "data"`.');
    expect(outputTypeProblems(body, TWO)).toEqual(['update_artifact passes output_type "data", which artemis-output-type does not declare']);
  });

  it("fails a separate-artifact line with no save_artifact call, even in a single-type skill", () => {
    const body = skill("- The answer bank is a separate artifact tagged `bank`.");
    expect(outputTypeProblems(body, ["answers"])).toEqual(['Output says "a separate artifact" with no save_artifact call that names its output_type']);
  });

  it("fails a separate-artifact save with no output_type in a single-type skill", () => {
    const body = skill('- A long transcript is saved as its own artifact: `save_artifact(type: "other", title: "Transcript")`.');
    expect(outputTypeProblems(body, ["summary"])).toEqual(['Output says "its own artifact", and a save_artifact call passes no output_type']);
  });

  it("leaves a single-type skill's plain save alone", () => {
    const body = skill('- **Becomes.** One artifact: `save_artifact(type: "other", title: "Summary")`. A rerun is `update_artifact`.');
    expect(outputTypeProblems(body, ["summary"])).toEqual([]);
  });

  it("reads the separate-artifact phrase only in the Output section", () => {
    const body = skill("- Done.", '`launch` saves its own artifact. `save_artifact(type: "other")`.');
    expect(outputTypeProblems(body, ["page"])).toEqual([]);
  });

  it("reads a call's arguments to its closing parenthesis, ignoring parentheses in strings", () => {
    const [call] = artifactCalls('`save_artifact(type: "other", title: "Video (visual)", output_type: "page")` then text output_type: "x"');
    expect(call?.withArgs).toBe(true);
    expect(call?.span).toBe('(type: "other", title: "Video (visual)", output_type: "page")');
  });

  it("returns an empty section when there is no Output heading", () => {
    expect(outputSection("# Skill\n\n## Method\n\ntext\n")).toBe("");
  });

  it("fails a section with two save_artifact calls when one names no output_type, even in a single-type skill", () => {
    const body = skill('- The plan: `save_artifact(type: "other", output_type: "plan")`. The playbook: `save_artifact(type: "other", title: "Playbook")`.');
    expect(outputTypeProblems(body, ["plan"])).toEqual(["Output has 2 save_artifact calls, and a save_artifact call passes no output_type"]);
  });

  it("reads a save_artifact call whose arguments span several lines", () => {
    const body = skill(
      ["- **Becomes.**", "", "  ```", "  save_artifact({", '    "type": "other",', '    "title": "Page",', '    "output_type": "page"', "  })", "  ```"].join("\n")
    );
    expect(outputTypeProblems(body, TWO)).toEqual([]);
    const [call] = artifactCalls(outputSection(body));
    expect(call?.withArgs).toBe(true);
    expect(call?.span).toContain('"output_type": "page"');
  });

  it("fails a multi-line save_artifact call with no output_type", () => {
    const body = skill(["- **Becomes.**", "  save_artifact({", '    "type": "other"', "  })"].join("\n"));
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types, and a save_artifact call passes no output_type"]);
  });

  it("lets a bare update_artifact mention take its type from the next sentence", () => {
    const body = skill('- **Becomes.** `save_artifact(type: "other", output_type: "page")`. A same-day rerun uses `update_artifact`. It passes `output_type: "page"`.');
    expect(outputTypeProblems(body, TWO)).toEqual([]);
  });

  it("does not let a bare update_artifact mention take a type from two sentences on", () => {
    const body = skill('- **Becomes.** A same-day rerun uses `update_artifact`. Nothing else changes. The page passes `output_type: "page"`.');
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types, and a update_artifact call passes no output_type"]);
  });

  it("fails a save whose title names one template while it passes the other output type", () => {
    const body = skill('- The playbook: `save_artifact(type: "other", title: "Playbook: <subject>", output_type: "strategy")`.');
    const titlePrefixes = { strategy: ["Strategy:"], "strategy-playbook": ["Playbook:"] };
    expect(outputTypeProblems(body, ["strategy", "strategy-playbook"], { titlePrefixes })).toEqual([
      'save_artifact titled "Playbook: <subject>" follows the strategy-playbook template but passes output_type "strategy"',
    ]);
  });

  it("matches the longest title prefix, so a longer template title is not mistaken for a shorter one", () => {
    const body = skill('- The evidence: `save_artifact(title: "Roadmap update evidence: Nov", output_type: "internal")`.');
    const titlePrefixes = { update: ["Roadmap update:"], internal: ["Roadmap update evidence:"] };
    expect(outputTypeProblems(body, ["update", "internal"], { titlePrefixes })).toEqual([]);
  });

  it("reads a template's title prefix from its title block", () => {
    const template = "# T\n\n## Title block\n\n- **Structure:** `# Playbook: <subject>`, then one line.\n\n## 1. Next\n";
    expect(templateTitlePrefix(template)).toBe("Playbook:");
    expect(templateTitlePrefix("# T\n\n## Title block\n\n- **Structure:** `# <Full name>`.\n\n## 1. Next\n")).toBeNull();
  });

  it("checks calls with arguments outside the Output section in a multi-type skill", () => {
    const body = skill('- Done: `save_artifact(type: "other", output_type: "page")`.', '8. After the owner confirms, `update_artifact(artifact_id, content)` on the bank.');
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types (outside Output), and a update_artifact call passes no output_type"]);
  });

  it("handles escaped quotes inside a call's strings", () => {
    const [call] = artifactCalls('`save_artifact(title: "Close \\" ) here", output_type: "page")` and more)');
    expect(call?.span).toBe('(title: "Close \\" ) here", output_type: "page")');
  });

  it("does not end a bare mention's sentence at e.g. or i.e.", () => {
    const body = skill('- A rerun uses `update_artifact`, e.g. for a typo, i.e. the same artifact. It passes `output_type: "page"`.');
    expect(outputTypeProblems(body, TWO)).toEqual([]);
  });

  describe("types whose template title has no fixed prefix", () => {
    const competitors = ["comparison-page", "competitive-asset-audit", "competitor-data"];
    const competitorPrefixes = titlePrefixesFor("competitors", { "competitive-asset-audit": "Competitive asset audit:", "competitor-data": "Competitor data:" });

    it("fails a comparison page saved as another competitors type", () => {
      const body = skill('- The page: `save_artifact(type: "landing_page", title: "Comparison page: Acme vs Northwind 2026-11-27", output_type: "competitor-data")`.');
      expect(outputTypeProblems(body, competitors, { titlePrefixes: competitorPrefixes })).toEqual([
        'save_artifact titled "Comparison page: Acme vs Northwind 2026-11-27" follows the comparison-page template but passes output_type "competitor-data"',
      ]);
    });

    it("passes a comparison page saved as comparison-page", () => {
      const body = skill('- The page: `save_artifact(title: "Comparison page: Acme vs Northwind", output_type: "comparison-page")`.');
      expect(outputTypeProblems(body, competitors, { titlePrefixes: competitorPrefixes })).toEqual([]);
    });

    it("fails a council advisor saved as a council session", () => {
      const prefixes = titlePrefixesFor("marketing-council", { "council-session": "Council session:" });
      const body = skill('- An advisor: `save_artifact(type: "other", title: "Advisor: Maria Okafor", output_type: "council-session")`.');
      expect(outputTypeProblems(body, ["council-session", "council-advisor"], { titlePrefixes: prefixes })).toEqual([
        'save_artifact titled "Advisor: Maria Okafor" follows the council-advisor template but passes output_type "council-session"',
      ]);
    });
  });

  it("ends a sentence at etc.", () => {
    const body = skill('- A rerun uses `update_artifact` for typos, links etc. Nothing else changes. It passes `output_type: "page"`.');
    expect(outputTypeProblems(body, TWO)).toEqual(["the skill declares 2 output types, and a update_artifact call passes no output_type"]);
  });

  it("fails a watch-video summary saved as a transcript", () => {
    const prefixes = titlePrefixesFor("watch-video", { "video-summary": "Summary:", "video-transcript": "Transcript:" });
    const body = skill('- The summary: `save_artifact(type: "other", title: "Video: Launch stream (transcript) 2026-11-24", output_type: "video-transcript")`.');
    expect(outputTypeProblems(body, ["video-summary", "video-transcript"], { titlePrefixes: prefixes })).toEqual([
      'save_artifact titled "Video: Launch stream (transcript) 2026-11-24" follows the video-summary template but passes output_type "video-transcript"',
    ]);
  });

  describe("EXTRA_TITLE_PREFIXES matches the catalog", () => {
    const root = join(import.meta.dirname, "..");
    for (const [skillName, types] of Object.entries(EXTRA_TITLE_PREFIXES)) {
      for (const [type, prefixes] of Object.entries(types)) {
        it(`${skillName} declares ${type} and saves with each of its prefixes`, () => {
          const text = readFileSync(join(root, "skills", skillName, "SKILL.md"), "utf8");
          const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
          const meta = (parse(match?.[1] ?? "") as { metadata?: Record<string, unknown> } | null)?.metadata ?? {};
          const declared = String(meta["artemis-output-type"] ?? "").split(",").map((t) => t.trim());
          expect(declared).toContain(type);
          const titles = artifactCalls(text)
            .filter((c) => c.name === "save_artifact" && c.withArgs)
            .map((c) => /\btitle"?\s*:\s*"([^"]*)"/.exec(c.span)?.[1] ?? "");
          for (const prefix of prefixes) expect(titles.some((t) => t.toLowerCase().startsWith(prefix.toLowerCase()))).toBe(true);
        });
      }
    }
  });
});


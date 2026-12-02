import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CompletionRequest } from "../src/gateway/types.ts";
import type { Harness } from "../src/harness.ts";
import { main, type ProgramDeps } from "../src/program.ts";
import { readRecord, writeRecord } from "../src/release/record.ts";
import { factoryFor, FIXTURE_WORKSPACE, makeConfig, PLUGIN, ScriptedAdapter, text, toolCall } from "./helpers.ts";

const SHA = "f".repeat(40);
const PLUGIN_ROOT = join(PLUGIN.skills, "..");

/** A model that calls get_context once, answers, and passes every assertion when graded. */
function passingAdapter(pass = true): ScriptedAdapter {
  return new ScriptedAdapter([], (req: CompletionRequest) => {
    if (req.purpose === "eval-grade") {
      const user = (req.messages[0]!.content[0] as { text: string }).text;
      const assertions = [...user.matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]!);
      return text(JSON.stringify({ results: assertions.map((a) => ({ assertion: a, pass, reason: "graded" })) }));
    }
    const last = req.messages.at(-1)!;
    if (last.content.some((p) => p.type === "tool_result")) return text("Done.");
    return toolCall("get_context", {});
  });
}

function harnessDeps(over: Partial<ProgramDeps> = {}): { deps: ProgramDeps; lines: string[]; root: string } {
  const lines: string[] = [];
  const root = mkdtempSync(join(tmpdir(), "artemis-cli-"));
  return {
    lines,
    root,
    deps: {
      out: (l) => lines.push(l),
      root,
      env: { ARTEMIS_SKILLS_DIR: PLUGIN_ROOT },
      config: async () => makeConfig(),
      adapterFactory: factoryFor(passingAdapter()),
      git: { head: () => SHA, dirty: () => [], root: () => root },
      ...over,
    },
  };
}

describe("artemis eval", () => {
  it("runs one skill through the gateway and prints the receipt", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["eval", "demo-report", "--fixtures", FIXTURE_WORKSPACE], deps)).toBe(0);
    expect(lines[0]).toMatch(/^PASS demo-report \(\$\d+\.\d{4}, \d+ in \/ \d+ out, claude-haiku-5-5, claude-sonnet-5-5\)/);
    expect(lines.at(-1)).toMatch(/^1 of 1 skills passed; cost \$/);
  });

  it("runs every skill with --all and exits 1 when one fails", async () => {
    const { deps, lines } = harnessDeps({ adapterFactory: factoryFor(passingAdapter(false)) });
    expect(await main(["eval", "--all", "--fixtures", FIXTURE_WORKSPACE], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/^0 of 2 skills passed/);
    expect(lines.some((l) => l.startsWith("FAIL demo-report"))).toBe(true);
  });

  it("refuses no skill, an unknown skill and an unknown harness", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["eval"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("artemis: name a skill or pass --all");
    expect(await main(["eval", "nope"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("artemis: unknown skill nope");
    expect(await main(["eval", "demo-report", "--harness", "other"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--harness must be gateway or claude-code/);
  });

  it("selects the Claude Code harness and reports a harness error per skill", async () => {
    const seen: string[] = [];
    const cc = (): Harness => async (skill) => {
      seen.push(skill);
      if (skill === "demo-post") throw new Error("claude not logged in");
      return { cases: [{ id: 1, results: [{ assertion: "a", pass: true, reason: "" }] }], receipt: { models: ["claude-x"], inputTokens: 3, outputTokens: 4, costUsd: 0.25 } };
    };
    const { deps, lines } = harnessDeps({ claudeCode: cc });
    expect(await main(["eval", "--all", "--harness", "claude-code"], deps)).toBe(1);
    expect(seen).toEqual(["demo-post", "demo-report"]);
    expect(lines).toContain("FAIL demo-post: claude not logged in");
    expect(lines).toContain("PASS demo-report ($0.2500, 3 in / 4 out, claude-x)");
  });

  it("prints help and exits 0", async () => {
    const { deps, lines } = harnessDeps();
    expect(await main(["--help"], deps)).toBe(0);
    expect(lines.join("\n")).toContain("approve");
  });
});

describe("artemis release, status and approve", () => {
  it("writes the record for HEAD, then approve stores the approval in it", async () => {
    const { deps, lines, root } = harnessDeps();
    const sealed = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
    writeFileSync(sealed, JSON.stringify([{ skill: "demo-report", prompt: "SECRET weekly numbers", assertions: ["SECRET assertion"] }]));
    const code = await main(["release", "--k", "1", "--sealed", sealed, "--fixtures", FIXTURE_WORKSPACE], deps);
    expect(code).toBe(0);
    expect(lines).toContain("sealed 1: 1/1");
    expect(lines.join("\n")).not.toContain("SECRET");
    const record = readRecord(join(root, "releases"), SHA)!;
    expect(record).toMatchObject({ passed: true, scope: "all", k: 1, harness: "gateway" });
    expect(Object.keys(record.skills)).toEqual(["demo-post", "demo-report"]);

    expect(await main(["release", "status", SHA.slice(0, 8)], deps)).toBe(1);
    expect(lines.at(-1)).toContain("not approved; does not ship");
    expect(await main(["approve", SHA.slice(0, 8), "--by", "Tessa"], deps)).toBe(0);
    expect(lines.at(-1)).toBe(`approved ${SHA} by Tessa; commit releases/${SHA}.json`);
    expect(await main(["release", "status", SHA], deps)).toBe(0);
    expect(lines.at(-1)).toMatch(/approved by Tessa at .*; ships$/);
    expect(await main(["approve", SHA, "--by", "Other"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/already approved by Tessa/);
    expect(await main(["approve", SHA, "--by", "Other", "--force"], deps)).toBe(0);
    expect(JSON.parse(readFileSync(join(root, "releases", `${SHA}.json`), "utf8")).approval.by).toBe("Other");
  });

  it("reads sealed cases from ARTEMIS_SEALED_CASES, narrows with --skills, and refuses without sealed cases", async () => {
    const { deps, lines, root } = harnessDeps();
    expect(await main(["release"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/no sealed cases/);
    const sealed = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
    writeFileSync(sealed, JSON.stringify([{ skill: "demo-post", prompt: "p", assertions: ["a"] }]));
    const env = { ARTEMIS_SKILLS_DIR: PLUGIN_ROOT, ARTEMIS_SEALED_CASES: sealed };
    expect(await main(["release", "--k", "1", "--skills", "demo-report", "--fixtures", FIXTURE_WORKSPACE], { ...deps, env })).toBe(0);
    expect(readRecord(join(root, "releases"), SHA)!.scope).toEqual(["demo-report"]);
    expect(await main(["approve", SHA, "--by", "Tessa"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/covers only demo-report/);
    expect(await main(["release", "--k", "0", "--sealed", sealed], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/--k must be a positive integer/);
  });

  it("status of an unknown sha says not checked", async () => {
    const { deps, lines, root } = harnessDeps();
    expect(await main(["release", "status", "1234567"], deps)).toBe(1);
    expect(lines.at(-1)).toBe("1234567: not checked, not approved");
    writeRecord(join(root, "releases"), {
      sha: SHA, created_at: "t", k: 1, harness: "gateway", scope: "all", models: [], tokens: { input: 0, output: 0 }, cost_usd: 0,
      skills: {}, sealed: { count: 0, cases: {}, passed: true }, passed: false,
    });
    expect(await main(["release", "status", SHA], deps)).toBe(1);
    expect(lines.at(-1)).toContain("failed");
  });
});

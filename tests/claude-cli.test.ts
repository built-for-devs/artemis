import { describe, expect, it, vi } from "vitest";
import { emptyWorkspace } from "../src/eval/fake-quiver-workspace.ts";

const calls: { args: string[]; stdin?: string; cwd?: string; env?: Record<string, string | undefined> }[] = [];
vi.mock("../scripts/claude-code-eval/claude-cli.ts", async (orig) => ({
  ...(await orig<object>()),
  runClaude: vi.fn(async (o: { args: string[]; stdin?: string; cwd?: string; env?: Record<string, string | undefined> }) => {
    calls.push(o);
    return { stdout: "", stderr: "", code: null, timedOut: true };
  }),
}));

const { childEnv, MCP_START_TIMEOUT_MS, parseStream, unconnectedServers } = await import("../scripts/claude-code-eval/claude-cli.ts");
const { SOURCE_KINDS } = await import("../scripts/claude-code-eval/fake-sources.ts");
const { defaultOptions, runArgs, runEval } = await import("../scripts/claude-code-eval/run.ts");

const PROMPT = "SECRET-SEALED-PROMPT write the weekly report";

describe("tool uses outside the call log", () => {
  it("leaves out every server that logs its own calls, so no call reaches the grader twice", () => {
    const names = ["Skill", "Read", "mcp__other__x", ...["quiver", "treg", ...SOURCE_KINDS].map((s) => `mcp__${s}__op`)];
    const event = { type: "assistant", message: { content: names.map((name, i) => ({ type: "tool_use", id: String(i), name, input: {} })) } };
    expect(parseStream(JSON.stringify(event)).otherToolUses.map((u) => u.name)).toEqual(["Skill", "Read", "mcp__other__x"]);
  });
});

describe("Claude Code harness process boundary", () => {
  it("passes only an allowlisted environment: no API keys, tokens or sealed-case paths", () => {
    const env = childEnv({
      PATH: "/usr/bin",
      HOME: "/home/m",
      LANG: "en_US.UTF-8",
      TMPDIR: "/tmp",
      HTTPS_PROXY: "http://proxy",
      ANTHROPIC_API_KEY: "sk-ant-x",
      OPENAI_API_KEY: "sk-x",
      OPENROUTER_API_KEY: "x",
      GOOGLE_API_KEY: "x",
      GITHUB_TOKEN: "x",
      ARTEMIS_SEALED_CASES: "/secret/cases.json",
      AWS_SECRET_ACCESS_KEY: "x",
    });
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/m", LANG: "en_US.UTF-8", TMPDIR: "/tmp", HTTPS_PROXY: "http://proxy" });
  });

  it("restricts the run to the Skill and Read tools and keeps the prompt out of argv", () => {
    const args = runArgs(defaultOptions({ pluginDir: "/repo", fixtureDir: "/repo/fixtures/workspace" }), { treg: true, sources: ["analytics"] }, "skill-x", "/tmp/mcp.json");
    expect(args).toContain("-p");
    expect(args[args.indexOf("--permission-mode") + 1]).toBe("dontAsk");
    expect(args).not.toContain("bypassPermissions");
    const allowed = args.slice(args.indexOf("--allowedTools") + 1, args.indexOf("--allowedTools") + 7);
    expect(allowed).toEqual(["Skill", "Read(//repo/**)", "Read(//repo/fixtures/workspace/**)", "mcp__quiver", "mcp__treg", "mcp__analytics"]);
    expect(args[args.indexOf("--tools") + 1]).toBe("Skill,Read");
    expect(args[args.indexOf("--disallowedTools") + 1]).toBe("Bash");
    expect(args.join(" ")).not.toContain("SECRET");
  });

  it("scopes Read to the real path of each folder, through symlinks", async () => {
    const { mkdtempSync, mkdirSync, realpathSync, symlinkSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const base = mkdtempSync(join(tmpdir(), "artemis-real-"));
    mkdirSync(join(base, "plugin"));
    symlinkSync(join(base, "plugin"), join(base, "link"));
    const args = runArgs(defaultOptions({ pluginDir: join(base, "link"), fixtureDir: join(base, "plugin") }), { treg: false, sources: [] }, "s", "/tmp/mcp.json");
    expect(args).toContain(`Read(/${realpathSync(join(base, "plugin"))}/**)`);
    expect(args.join(" ")).not.toContain(`${join(base, "link")}/**`);
  });

  it("runEval sends the prompt on stdin, never in argv", async () => {
    calls.length = 0;
    const prep = { workspace: emptyWorkspace(), prompt: PROMPT, treg: false, sources: [], overlay: false, synth: null };
    await runEval("demo-post", { id: 1, prompt: PROMPT, expected_output: "", assertions: ["a"], files: [] }, defaultOptions({ pluginDir: "/repo" }), prep);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.stdin).toBe(PROMPT);
    expect(calls[0]!.args.join(" ")).not.toContain("SECRET");
    // Claude Code lets Read into its working folder without a rule, so that folder is a fresh, empty temp folder.
    expect(calls[0]!.cwd).toMatch(/artemis-cc-eval-demo-post-1-[^/]+\/cwd$/);
  });
});

describe("the servers a run needs", () => {
  it("names each one that was not connected at the start, and one Claude Code did not list", () => {
    const listed = [{ name: "quiver", status: "connected" }, { name: "treg", status: "failed" }];
    expect(unconnectedServers(["quiver", "treg", "analytics"], listed)).toEqual(["treg (failed)", "analytics (not listed)"]);
    expect(unconnectedServers(["quiver"], listed)).toEqual([]);
  });

  it("judges nothing when the output has no server list", () => {
    expect(unconnectedServers(["quiver"], null)).toEqual([]);
  });

  it("get longer to start than Claude Code's own 30 seconds, and the child is told so", async () => {
    expect(MCP_START_TIMEOUT_MS).toBeGreaterThan(30_000);
    const real = await vi.importActual<typeof import("../scripts/claude-code-eval/claude-cli.ts")>("../scripts/claude-code-eval/claude-cli.ts");
    const run = await real.runClaude({ bin: process.execPath, args: ["-p", "process.env.MCP_TIMEOUT"], cwd: process.cwd(), stdin: "", timeoutMs: 20_000 });
    expect(run.stdout.trim()).toBe(String(MCP_START_TIMEOUT_MS));
  });
});

// A release holds its commit and its repo: it stops when HEAD or a file its runs read changes, and
// refuses to start while another one runs. Fake harness; nothing is spawned but git.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { TreeChangedError } from "../src/errors.ts";
import type { Harness } from "../src/harness.ts";
import { main, type ProgramDeps } from "../src/program.ts";
import { realGit } from "../src/release/git.ts";
import { treeGuard } from "../src/release/guard.ts";
import { fileJournal, JOURNAL_FILE } from "../src/release/journal.ts";
import { withRunLock } from "../src/release/lock.ts";
import { READ_PATHSPECS } from "../src/release/pass-inputs.ts";
import { release } from "../src/release/run.ts";
import { AFTER_PROMPT_CODE } from "../src/release/scope.ts";
import { GATED_FILES, makeRepo, stubFingerprinter } from "./release-repo.ts";

const FILES = { ...GATED_FILES, ".gitignore": `*.log\ndist/\nnode_modules/\nscripts/claude-code-eval/results/\n`, "commands/go.md": "go\n", "hooks/hooks.json": "{}\n" };
const MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };

/** A release whose harness calls `during` on its `at`-th pass. */
function world(during: (dir: string) => void, at = 5, journaled = true) {
  const repo = makeRepo(FILES);
  // Every real checkout has these ignored folders, and no release may stop for them.
  for (const path of ["dist/cli.js", "dist/README.md", "node_modules/zod/README.md"]) write(path)(repo.dir);
  let calls = 0;
  const harness: Harness = async (skill, cases) => {
    // One pass after another, so passes end before the change and after it.
    const turn = (calls += 1);
    await new Promise((r) => setTimeout(r, turn * 60));
    if (turn === at) {
      // On a busy machine the first pass may still be on its way to the journal.
      for (let i = 0; i < 1000 && journaled && saved() === 0; i += 1) await new Promise((r) => setTimeout(r, 20));
      during(repo.dir);
    }
    const list = cases ?? (JSON.parse(repo.git.show(repo.first, `skills/${skill}/evals/evals.json`)!) as { evals: { id: number; assertions: string[] }[] }).evals;
    return { cases: list.map((c) => ({ id: c.id, results: c.assertions.map((assertion) => ({ assertion, pass: true, reason: "r" })) })), receipt: { models: ["m"], inputTokens: 1, outputTokens: 1, costUsd: 0 } };
  };
  const prints = stubFingerprinter(repo)(repo.first);
  if (!prints.ok) throw new Error(prints.reason);
  const run = (over: object = {}) => release({ git: repo.git, harness, harnessName: "claude-code", skills: ["alpha", "beta", "gamma"], scope: "all", sealed: [{ number: 1, skill: "alpha", prompt: "SECRET", assertions: ["SECRET"], expected_output: "" }], k: 3, recordsDir: join(repo.dir, "releases"), out: () => undefined, configuredModels: MODELS, journal: fileJournal(repo.git.sharedDir()), fingerprints: prints.skills, probe: prints.probe, ...over });
  const saved = (): number => (existsSync(join(repo.git.sharedDir(), JOURNAL_FILE)) ? readFileSync(join(repo.git.sharedDir(), JOURNAL_FILE), "utf8").trim().split("\n").length : 0);
  return { repo, run, saved };
}
const write = (path: string) => (dir: string): void => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), "changed\n");
};
const commit = (dir: string): void => void execFileSync("git", ["commit", "-q", "--allow-empty", "-m", "moved"], { cwd: dir });

describe("files that change during a release", { timeout: 60_000 }, () => {
  it.each<[string, (dir: string) => void, RegExp]>([
    ["a tracked file", write("skills/alpha/SKILL.md"), /skills\/alpha\/SKILL\.md/],
    ["an ignored file", write("skills/alpha/notes.log"), /skills\/alpha\/notes\.log/],
    ["an ignored folder in a plugin folder", write("src/dist/x.js"), /src\/dist/],
    ["an untracked file in a plugin folder", write("commands/new.md"), /commands\/new\.md/],
    ["a top-level doc", write("README.md"), /README\.md/],
    ["HEAD, with the same files", commit, /HEAD moved/],
    ["a file that was then put back", (dir) => { write("hooks/hooks.json")(dir); execFileSync("git", ["checkout", "-q", "--", "hooks"], { cwd: dir }); }, /hooks\/hooks\.json|changed and put back/],
  ])("stops for %s: no record, and only the passes before it are saved", async (_name, during, why) => {
    const w = world(during);
    const err = await w.run().then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(TreeChangedError);
    expect(String(err)).toMatch(why);
    expect(existsSync(join(w.repo.dir, "releases"))).toBe(false);
    expect(w.saved()).toBeGreaterThan(0);
    expect(w.saved()).toBeLessThanOrEqual(4);
  });

  it("stops a run narrowed with --skills too, and one whose last pass saw the change", async () => {
    const narrowed = world(write("skills/alpha/SKILL.md"), 5, false);
    await expect(narrowed.run({ scope: ["alpha"], skills: ["alpha"] })).rejects.toThrow(TreeChangedError);
    const last = world(write("skills/alpha/SKILL.md"), 12);
    await expect(last.run()).rejects.toThrow(TreeChangedError);
    expect(existsSync(join(last.repo.dir, "releases"))).toBe(false);
  });

  it("goes on when only its own output and files no run reads change", async () => {
    const w = world((dir) => ["releases/x.json", "scripts/claude-code-eval/results/r.json", "tests/a.test.ts", "notes.txt"].forEach((p) => write(p)(dir)));
    expect((await w.run()).passed).toBe(true);
  });

  it("refuses to start over files a run can read that are not in the commit", async () => {
    const w = world(() => undefined);
    write("src/debug.log")(w.repo.dir);
    await expect(w.run()).rejects.toThrow(/not in the commit \(src\/debug\.log\)/);
  });

  it("checks every path the key and the fingerprint's blind spots count", async () => {
    for (const path of ["commands", "agents", "hooks", ".mcp.json", "settings.json", "CLAUDE.md", "connectors", "release-gate", ...AFTER_PROMPT_CODE.map((e) => e.path)]) expect(READ_PATHSPECS.some((p) => path === p || path.startsWith(`${p}/`)), path).toBe(true);
    const repo = makeRepo(FILES);
    const guard = treeGuard(repo.git, repo.first);
    await Promise.all(Array.from({ length: 50 }, () => guard.check()));
    // Put back between two checks, a file matches the commit again but is still caught.
    const back = treeGuard(repo.git, repo.first);
    await back.check();
    write("hooks/hooks.json")(repo.dir);
    execFileSync("git", ["checkout", "-q", "--", "hooks"], { cwd: repo.dir });
    await expect(back.check()).rejects.toThrow(/changed and put back/);
    write("settings.json")(repo.dir);
    await expect(guard.check()).rejects.toThrow(/settings\.json/);
    // Once it failed it stays failed.
    execFileSync("rm", [join(repo.dir, "settings.json")]);
    await expect(guard.check()).rejects.toThrow(/settings\.json/);
  });
});

describe("the repo lock", () => {
  const root = (): string => mkdtempSync(join(tmpdir(), "artemis-lock-"));
  const other = (dir: string, pid: number): void => write(`lock-${pid}`)(dir);

  it("refuses while another process holds it, clears a dead one's, and lets go at the end", async () => {
    const dir = root();
    const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
    other(dir, child.pid!);
    await expect(withRunLock(dir, async () => "ran")).rejects.toThrow(new RegExp(`another artemis release is running in this repo or one of its worktrees \\(process ${child.pid}\\)`));
    expect(readdirSync(dir)).toEqual([`lock-${child.pid}`]);
    await new Promise((r) => { child.once("exit", r); child.kill(); });
    expect(await withRunLock(dir, async () => readdirSync(dir))).toEqual([`lock-${process.pid}`]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("refuses a second run in the same process, and is free again after a failure", async () => {
    const dir = root();
    await withRunLock(dir, () => expect(withRunLock(dir, async () => 1)).rejects.toThrow(/another artemis release/));
    await expect(withRunLock(dir, async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(await withRunLock(dir, async () => 1)).toBe(1);
  });

  it.each([[["--runs-only", "--skills", "alpha"]], [["--full"]]])("artemis release %j refuses and runs nothing", async (args) => {
    const repo = makeRepo(FILES);
    const sealed = join(root(), "cases.json");
    writeFileSync(sealed, JSON.stringify([{ skill: "alpha", prompt: "p", assertions: ["a"] }]));
    // The other release runs in a worktree: same lock.
    const elsewhere = join(root(), "wt");
    execFileSync("git", ["worktree", "add", "-q", elsewhere, "--detach"], { cwd: repo.dir });
    expect(realGit(elsewhere).sharedDir()).toBe(repo.git.sharedDir());
    other(realGit(elsewhere).sharedDir(), process.ppid);
    const lines: string[] = [];
    const deps: ProgramDeps = { out: (l) => lines.push(l), root: repo.dir, git: repo.git, env: { ARTEMIS_SEALED_CASES: sealed }, detectClaude: () => ({ signedIn: true, planBilling: true }), claudeCode: () => async () => { throw new Error("ran"); }, fingerprinter: stubFingerprinter(repo) };
    expect(await main(["release", ...args, "--yes"], deps)).toBe(1);
    expect(lines.at(-1)).toMatch(/another artemis release is running in this repo or one of its worktrees/);
  });
});

it("the first saved result wins over a later one of another process, and is the one used", async () => {
  const w = world(() => undefined);
  const mine = fileJournal(w.repo.git.sharedDir());
  // Another process finishes every pass, as failures, after this release read the journal.
  const late = { ...mine, put: (key: string, pass: Parameters<typeof mine.put>[1]) => {
    fileJournal(w.repo.git.sharedDir()).put(key, { ...pass, runs: Object.fromEntries(Object.entries(pass.runs).map(([id, r]) => [id, /^[+-]/.test(r) ? r.replaceAll("+", "-") : "fail"])) });
    mine.put(key, pass);
  } };
  const record = await w.run({ journal: late });
  expect(record.passed).toBe(false);
  expect(record.skills["beta"]!.cases["1"]!.runs).toEqual(["-", "-", "-"]);
  expect(record.sealed.cases["1"]!.runs).toEqual(["fail", "fail", "fail"]);
});

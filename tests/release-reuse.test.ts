// Finished passes are kept by what they depend on, not by commit: what reuses them and what does
// not, where the record says they came from, and --runs-only. Fake harness and fake fingerprints.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UsageLimitError } from "../src/errors.ts";
import type { Harness } from "../src/harness.ts";
import { main, type ProgramDeps } from "../src/program.ts";
import { realGit, type Git } from "../src/release/git.ts";
import { fileJournal, type Journal } from "../src/release/journal.ts";
import { names } from "../src/release/pass-inputs.ts";
import { recordProblems } from "../src/release/rules.ts";
import { release } from "../src/release/run.ts";
import { adapter, cachedGit, GATED_FILES, makeRepo, skill, stubFingerprinter, type TestRepo } from "./release-repo.ts";

const MODELS_FILE = "src/release/models.ts";
const FILES: Record<string, string> = {
  ...GATED_FILES,
  [MODELS_FILE]: readFileSync(join(import.meta.dirname, "..", MODELS_FILE), "utf8"),
  ".claude-plugin/plugin.json": JSON.stringify({ name: "artemis", version: "1" }),
  "package.json": JSON.stringify({ version: "1", dependencies: { zod: "4" } }),
  "docs/ADAPTERS.md": "adapters\n",
  "docs/OTHER.md": "other\n",
  "tests/x.test.ts": "x\n",
  // beta hands over to gamma by name.
  "skills/beta/SKILL.md": `${skill("beta", "none")}\nThen run /artemis:gamma. See docs/ADAPTERS.md.\n`,
};
const MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };

function world() {
  const made = makeRepo(FILES);
  const repo = { ...made, git: cachedGit(made.git) };
  const dir = join(repo.dir, "releases");
  const lines: string[] = [];
  const calls: string[] = [];
  const failing = new Set<string>();
  const harness: Harness = async (name, cases) => {
    calls.push(cases ? `${name}:sealed` : name);
    const list = cases ?? (JSON.parse(repo.git.show("HEAD", `skills/${name}/evals/evals.json`)!) as { evals: { id: number; assertions: string[] }[] }).evals;
    return { cases: list.map((c) => ({ id: c.id, results: c.assertions.map((assertion) => ({ assertion, pass: !failing.has(name), reason: "r" })) })), receipt: { models: ["m"], inputTokens: 1, outputTokens: 1, costUsd: 0.1 } };
  };
  const full = ({ prints, now, ...over }: { prints?: boolean; force?: boolean; now?: Date; claudeVersion?: string; harness?: Harness; git?: Git; journal?: Journal; head?: string } = {}) => {
    calls.length = 0;
    lines.length = 0;
    // The stub reads only the skill's own folder, so the other inputs below are the key's own work.
    const p = stubFingerprinter(repo)(repo.git.head());
    if (!p.ok) throw new Error(p.reason);
    return release({ git: repo.git, harness, harnessName: "claude-code", skills: ["alpha", "beta", "gamma"], scope: "all", sealed: [{ number: 1, skill: "alpha", prompt: "SECRET", assertions: ["SECRET"], expected_output: "" }], k: 3, recordsDir: dir, out: (l) => lines.push(l), configuredModels: MODELS, journal: fileJournal(repo.git.sharedDir()), ...(now ? { now: () => now } : {}), ...over, ...(prints === false ? {} : { fingerprints: p.skills, probe: p.probe }) });
  };
  return { repo, dir, lines, calls, failing, harness, full };
}
const ran = (calls: string[]): string[] => [...new Set(calls)].sort();
const EVERYTHING = ["alpha", "alpha:sealed", "beta", "gamma"];

describe("reusing passes across commits", { timeout: 120_000 }, () => {
  it("keeps a failed record's passes, failures too, when nothing they depend on changed", async () => {
    const w = world();
    w.failing.add("gamma");
    const first = await w.full();
    expect(first.passed).toBe(false);
    expect(ran(w.calls)).toEqual(EVERYTHING);
    expect(existsSync(join(w.dir, `${w.repo.first}.reused.json`))).toBe(false);

    // Docs no skill names, tests, the release CLI and version numbers reach no run.
    w.failing.clear();
    const head = w.repo.commit({ "docs/OTHER.md": "new\n", "tests/x.test.ts": "y\n", "src/release/run.ts": "export const r = 2;\n", ".claude-plugin/plugin.json": JSON.stringify({ name: "artemis", version: "2" }), "package.json": JSON.stringify({ version: "2", dependencies: { zod: "4" } }) });
    const second = await w.full();
    expect(w.calls).toEqual([]);
    expect([second.sha, second.passed]).toEqual([head, false]);
    expect([second.skills, second.sealed, second.cost_usd]).toEqual([first.skills, first.sealed, first.cost_usd]);
    const from = w.repo.first;
    expect(w.lines).toContain(`Reused finished runs from commit ${from.slice(0, 7)} (same inputs): alpha (3), beta (3), gamma (3); sealed cases 1 (3).`);
    const sidecar = readFileSync(join(w.dir, `${head}.reused.json`), "utf8");
    expect(JSON.parse(sidecar)).toEqual({ sha: head, reused: [{ commit: from, skills: { alpha: [1, 2, 3], beta: [1, 2, 3], gamma: [1, 2, 3] }, sealed: { "1": [1, 2, 3] } }] });
    expect(sidecar).not.toContain("SECRET");
    expect(recordProblems(JSON.parse(readFileSync(join(w.dir, `${head}.json`), "utf8")), head)).toEqual([]);

    // Fixing the failed skill reruns it and the skill that names it; the release passes and ends its passes.
    w.repo.commit({ "skills/gamma/SKILL.md": skill("gamma", "crm, treg (optional)", "2") });
    expect((await w.full()).passed).toBe(true);
    expect(ran(w.calls)).toEqual(["beta", "gamma"]);
    w.repo.commit({ "docs/OTHER.md": "newer\n" });
    await w.full();
    expect(ran(w.calls)).toEqual(EVERYTHING);
  });

  it("reruns what a change could reach", async () => {
    const w = world();
    w.failing.add("gamma");
    await w.full();
    const change = async (files: Record<string, string | null>): Promise<string[]> => {
      w.repo.commit(files);
      await w.full();
      return ran(w.calls);
    };
    expect(await change({ "skills/alpha/references/new.md": "more\n" })).toEqual(["alpha", "alpha:sealed"]);
    expect(await change({ "skills/conventions/SKILL.md": skill("conventions", "none", "2") })).toEqual(EVERYTHING);
    expect(await change({ "scripts/claude-code-eval/run.ts": "export const c = 2;\n" })).toEqual(EVERYTHING);
    expect(await change({ "scripts/claude-code-eval/README.md": "# new\n" })).toEqual([]);
    expect(await change({ "src/harness.ts": "export const h = 2;\n" })).toEqual(EVERYTHING);
    expect(await change({ "src/eval/index.ts": "export const x = 2;\n" })).toEqual(EVERYTHING);
    expect(await change({ "fixtures/workspace/context.json": '{"a":1}\n' })).toEqual(EVERYTHING);
    expect(await change({ "package.json": JSON.stringify({ version: "2", dependencies: { zod: "5" } }) })).toEqual(EVERYTHING);
    expect(await change({ ".claude-plugin/plugin.json": JSON.stringify({ name: "artemis", hooks: "./h.json" }) })).toEqual(EVERYTHING);
    // An adapter reaches the skills that declare its category; a doc, the skills that name it.
    expect(await change({ "adapters/crm-hubspot/SKILL.md": adapter("crm-hubspot", "crm", "2") })).toEqual(["gamma"]);
    expect(await change({ "docs/ADAPTERS.md": "new\n" })).toEqual(["beta"]);
    // Every skill's description is listed to every Claude Code session.
    expect(await change({ "skills/gamma/SKILL.md": skill("gamma", "crm, treg (optional)").replace("wants gamma", "asks for gamma") })).toEqual(EVERYTHING);
  });

  it("reruns for a top-level doc a skill names, and only sealed passes for the sealed-case code", async () => {
    const w = world();
    w.failing.add("gamma");
    w.repo.commit({ "CONTRIBUTING.md": "one\n", "src/release/sealed.ts": "export const s = 1;\n", "skills/alpha/SKILL.md": `${skill("alpha", "none")}\nSee \`CONTRIBUTING.md\`.\n` });
    await w.full();
    w.repo.commit({ "CONTRIBUTING.md": "two\n" });
    await w.full();
    expect(ran(w.calls)).toEqual(["alpha", "alpha:sealed"]);
    w.repo.commit({ "README.md": "# other\n" });
    await w.full();
    expect(ran(w.calls)).toEqual([]);
    w.repo.commit({ "src/release/sealed.ts": "export const s = 2;\n" });
    await w.full();
    expect(ran(w.calls)).toEqual(["alpha:sealed"]);
  });

  it("reruns a skill whose fixtures hold {{today}} on another local day, with or without fingerprints", async () => {
    const w = world();
    w.failing.add("gamma");
    w.repo.commit({ "skills/beta/evals/fixtures/1.json": '{"at":"{{today-2d}}"}\n' });
    for (const prints of [true, false]) {
      await w.full({ prints, force: true, now: new Date(2026, 11, 1, 0, 5) });
      await w.full({ prints, force: true, now: new Date(2026, 11, 1, 23, 55) });
      expect(ran(w.calls)).toEqual([]);
      await w.full({ prints, force: true, now: new Date(2026, 11, 2, 0, 5) });
      expect(ran(w.calls)).toEqual(["beta"]);
    }
  });

  it("keeps the Claude Code version with each pass and shows it, but does not key on it", async () => {
    const w = world();
    w.failing.add("gamma");
    const from = w.repo.git.head();
    await w.full({ claudeVersion: "2.1.1" });
    expect(w.lines).toContain("Claude Code 2.1.1 ran these evals.");
    const head = w.repo.commit({ "docs/OTHER.md": "new\n" });
    await w.full({ claudeVersion: "2.1.2" });
    expect(w.calls).toEqual([]);
    expect(w.lines.some((l) => l.startsWith(`Reused finished runs from commit ${from.slice(0, 7)} (same inputs; Claude Code 2.1.1): `))).toBe(true);
    expect(JSON.parse(readFileSync(join(w.dir, `${head}.reused.json`), "utf8"))).toMatchObject({ reused: [{ commit: from, claude_code: ["2.1.1"] }] });
  });

  it("says why a case did not finish, except for a sealed one", async () => {
    const w = world();
    await expect(w.full({ harness: async (name, cases) => { throw new Error(`${name} ${cases ? "SECRET" : "broke"}`); } })).rejects.toThrow(/beta eval 1 run 2.*sealed 1 run 1/);
    expect(w.lines).toContain("beta eval 1 run 2 did not finish: beta broke");
    expect(w.lines).toContain("sealed 1 run 2 did not finish");
    expect(w.lines.join("\n")).not.toContain("SECRET");
  });

  it("says which check failed and why, except for a sealed case", async () => {
    const w = world();
    w.failing.add("gamma").add("alpha");
    const text = (JSON.parse(w.repo.git.show("HEAD", "skills/gamma/evals/evals.json")!) as { evals: { assertions: string[] }[] }).evals[0]!.assertions[0]!;
    await w.full();
    expect(w.lines).toContain(`gamma eval 1 run 2 failed check 1 "${text}": r`);
    expect(w.lines.some((l) => l.startsWith("beta eval") && l.includes("failed check"))).toBe(false);
    expect(w.lines.join("\n")).not.toContain("SECRET");
  });

  it("another worktree reuses a failure, through the shared journal", async () => {
    const w = world();
    w.failing.add("gamma");
    await w.full();
    const elsewhere = join(mkdtempSync(join(tmpdir(), "artemis-wt-")), "wt");
    execFileSync("git", ["worktree", "add", "-q", "--detach", elsewhere], { cwd: w.repo.dir });
    const git = realGit(elsewhere);
    expect((await w.full({ git, journal: fileJournal(git.sharedDir()), force: true })).passed).toBe(false);
    expect(w.calls).toEqual([]);
  });

  it("refuses a HEAD the plan was not made for", async () => {
    const w = world();
    const head = w.repo.git.head();
    w.repo.commit({ "docs/OTHER.md": "new\n" });
    await expect(w.full({ head })).rejects.toThrow(/HEAD moved from .* since this release was planned/);
    expect(w.calls).toEqual([]);
  });

  it("without fingerprints, passes count for their own commit only", async () => {
    const w = world();
    w.failing.add("gamma");
    await w.full({ prints: false });
    expect(w.lines[0]).toMatch(/No eval fingerprints/);
    w.repo.commit({ "docs/OTHER.md": "new\n" });
    await w.full({ prints: false });
    expect(ran(w.calls)).toEqual(EVERYTHING);
  });

  it("finds the skills and adapters a text names", () => {
    for (const text of ["run /artemis:brief", "see ../brief/SKILL.md", "the `brief` skill", "**brief**", "skills/brief/references/x.md"]) expect(names(text, "brief"), text).toBe(true);
    for (const text of ["a brief note", "artemis:brief-writer", "page-brief"]) expect(names(text, "brief"), text).toBe(false);
    expect(names("see page-brief.", "page-brief")).toBe(true);
    expect(names("landing-page-brief", "page-brief")).toBe(false);
  });
});

describe("artemis release --runs-only", { timeout: 120_000 }, () => {
  const sealedFile = (): string => {
    const file = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
    writeFileSync(file, JSON.stringify([{ skill: "alpha", prompt: "SECRET", assertions: ["SECRET a"] }, { skill: "gamma", prompt: "SECRET", assertions: ["SECRET a"] }]));
    return file;
  };
  const cli = (w: ReturnType<typeof world>, over: Partial<ProgramDeps> = {}) => {
    const given: (number | undefined)[] = [];
    const deps: ProgramDeps = { out: (l) => w.lines.push(l), root: w.repo.dir, git: w.repo.git, env: {}, detectClaude: () => ({ signedIn: true, planBilling: true }), claudeCode: (_p, _d, _m, n) => (given.push(n), w.harness), fingerprinter: stubFingerprinter(w.repo as TestRepo), ...over };
    return { given, run: (...args: string[]) => { w.calls.length = 0; w.lines.length = 0; return main(["release", ...args], deps); } };
  };

  it("saves the runs of named skills and of the sealed cases, writes no record, and a full release reuses them", async () => {
    const w = world();
    w.failing.add("gamma");
    const { run, given } = cli(w);
    const sealed = sealedFile();
    expect(await run("--runs-only", "--skills", "alpha", "--concurrency", "9", "--yes")).toBe(0);
    expect(ran(w.calls)).toEqual(["alpha"]);
    expect(w.lines[0]).toMatch(/^Runs only at [0-9a-f]{7}: alpha \(2 eval cases\) x k=3\. No record is written/);
    expect(w.lines).toContain("eval alpha: pass (1 3/3, 2 3/3)");
    expect(w.lines.at(-1)).toMatch(/1 of 1 skills passed.*No record was written/);
    expect(await run("--runs-only", "--sealed-only", "--sealed", sealed, "--yes")).toBe(1);
    expect(ran(w.calls)).toEqual(["alpha:sealed", "gamma:sealed"]);
    expect(w.lines.filter((l) => l.startsWith("sealed "))).toEqual(["sealed 1: 3/3", "sealed 2: 0/3"]);
    expect(w.lines.join("\n")).not.toContain("SECRET");
    expect(existsSync(w.dir)).toBe(false);
    expect(given).toEqual([9, 4]);

    const head = w.repo.commit({ "docs/OTHER.md": "new\n" });
    expect(await run("--full", "--sealed", sealed, "--yes")).toBe(1);
    expect(ran(w.calls)).toEqual(["beta", "gamma"]);
    expect(readdirSync(w.dir).sort()).toEqual([`${head}.json`, `${head}.reused.json`]);
  });

  it("refuses a dirty tree, upstream skills, a bad --concurrency and flags that do not fit, before anything runs", async () => {
    const w = world();
    const { run } = cli(w);
    const refused = async (why: RegExp, ...args: string[]): Promise<void> => {
      expect(await run(...args)).toBe(1);
      expect(w.lines.at(-1)).toMatch(why);
      expect(w.calls).toEqual([]);
    };
    await refused(/either --skills <list> or --sealed-only/, "--runs-only", "--yes");
    await refused(/either --skills <list> or --sealed-only/, "--runs-only", "--sealed-only", "--skills", "alpha");
    await refused(/--sealed-only needs --runs-only/, "--sealed-only");
    await refused(/takes no --full/, "--runs-only", "--skills", "alpha", "--force");
    await refused(/--concurrency must be a positive integer/, "--runs-only", "--skills", "alpha", "--concurrency", "0");
    await refused(/no sealed cases/, "--runs-only", "--sealed-only", "--yes");
    writeFileSync(join(w.repo.dir, "skills/alpha/SKILL.md"), "edited");
    await refused(/uncommitted changes/, "--runs-only", "--skills", "alpha", "--yes");
    w.repo.commit({
      "release-gate/gate.json": JSON.stringify({ rule: 3, sample: [{ skill: "beta", reason: "stands in for the rest" }], upstream_tested: ["coreyhaines31/marketingskills"] }),
      "skills/gamma/SKILL.md": skill("gamma", "none").replace("metadata:\n", 'metadata:\n  artemis-source: "coreyhaines31/marketingskills"\n'),
    });
    await refused(/gamma is vendored from a repo that tests it/, "--runs-only", "--skills", "gamma", "--yes");
  });

  it("finishes the other skills when a case does not finish, names it, exits 1, and runs only that one again", async () => {
    const w = world();
    let broken = true;
    const { run } = cli(w, { claudeCode: () => async (name, cases, hooks) => {
      const res = await w.harness(name, cases);
      const list = res.cases.filter((c) => hooks!.only.has(c.id));
      w.calls.push(...list.map((c) => `${name} ${c.id}`));
      return { ...res, cases: list.map((c) => (broken && name === "alpha" && c.id === 2 ? { ...c, results: [], error: "API down", unfinished: "API down" } : c)) };
    } });
    expect(await run("--runs-only", "--skills", "alpha,beta", "--yes")).toBe(1);
    expect(w.lines).toContain("eval alpha: not finished");
    expect(w.lines).toContain("eval beta: pass (1 3/3)");
    expect(w.lines.at(-1)).toMatch(/^3 case runs did not finish.*alpha eval 2 run 1, alpha eval 2 run 2, alpha eval 2 run 3\..*it runs only what is missing/);
    broken = false;
    expect(await run("--runs-only", "--skills", "alpha,beta", "--yes")).toBe(0);
    expect(w.calls.filter((c) => c.includes(" "))).toEqual(["alpha 2", "alpha 2", "alpha 2"]);
  });

  it("refuses when HEAD moved while the question was open", async () => {
    const w = world();
    const { run } = cli(w, { confirm: async () => { w.repo.commit({ "docs/OTHER.md": "new\n" }); return true; } });
    expect(await run("--runs-only", "--skills", "alpha")).toBe(1);
    expect(w.lines.at(-1)).toMatch(/HEAD moved from .* since this release was planned/);
    expect(w.calls).toEqual([]);
  });

  it("a usage limit exits non-zero and says how to go on", async () => {
    const w = world();
    const { run } = cli(w, { claudeCode: () => async () => { throw new UsageLimitError(); } });
    expect(await run("--runs-only", "--skills", "alpha", "--yes")).toBe(1);
    expect(w.lines.at(-1)).toMatch(/^artemis: stopped at a Claude plan usage limit.*run the same command again after the limit resets/);
  });
});

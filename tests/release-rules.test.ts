import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePorcelainZ, realGit, type Git } from "../src/release/git.ts";
import { isApproved, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { recordProblems, verify } from "../src/release/verify.ts";

const SHA = "a".repeat(40);
const TREES = { skills: "1".repeat(40), adapters: "2".repeat(40), fixtures: "3".repeat(40) };
const tmp = (): string => mkdtempSync(join(tmpdir(), "artemis-rules-"));

/** The real src/config.ts, so verify reads the default models. */
const CONFIG = readFileSync(join(import.meta.dirname, "..", "src", "config.ts"), "utf8");

function full(over: Partial<ReleaseRecordInput> = {}): ReleaseRecordInput {
  return {
    sha: SHA,
    created_at: "2026-12-01T10:00:00.000Z",
    k: 3,
    harness: "gateway",
    scope: "all",
    trees: TREES,
    configured_models: { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" },
    models: ["claude-sonnet-5-5", "claude-haiku-5-5"],
    tokens: { input: 1, output: 1 },
    cost_usd: 0,
    skills: { brief: { passed: true, cases: { "1": 3, "2": 3 } } },
    sealed: { count: 2, cases: { "1": 3, "2": 3 }, passed: true, manifest_sha256: "e".repeat(64) },
    passed: true,
    approval: { sha: SHA, by: "Tessa", at: "2026-12-01T12:00:00.000Z" },
    ...over,
  };
}

const git = (over: Partial<Git> = {}): Git => ({
  head: () => SHA,
  dirty: () => [],
  changedIn: () => [],
  sharedDir: () => "/repo/.git/artemis-release",
  now: async () => ({ head: "", changed: [], newest: 0 }),
  root: () => "/repo",
  tree: (_rev, path) => TREES[path as keyof typeof TREES] ?? null,
  files: (_rev, path) => (path === "skills" ? ["skills/brief/SKILL.md", "skills/brief/evals/evals.json", "skills/conventions/SKILL.md", "skills/_template/README.md"] : []),
  show: (_rev, path) => (path === "skills/brief/evals/evals.json" ? JSON.stringify({ skill_name: "brief", evals: [{ id: 1, prompt: "p" }, { id: 2, prompt: "q" }] }) : path === "src/config.ts" ? CONFIG : null),
  blobs: () => ({}),
  distance: () => null,
  resolve: (ref) => ref,
  touched: () => false,
  ...over,
});

describe("record rules", () => {
  it("accepts a full, passed, approved record", () => {
    expect(recordProblems(full(), SHA)).toEqual([]);
  });

  it("rejects a pass that is not a full, every-run pass", () => {
    expect(recordProblems(full({ scope: ["brief"] }), SHA).join()).toMatch(/scope/);
    expect(recordProblems(full({ skills: { brief: { passed: false, cases: { "1": 3 } } } }), SHA).join()).toMatch(/brief/);
    expect(recordProblems(full({ skills: { brief: { passed: true, cases: { "1": 2 } } } }), SHA).join()).toMatch(/brief case 1/);
    expect(recordProblems(full({ skills: {} }), SHA).join()).toMatch(/no skills/);
    expect(recordProblems(full({ sealed: { count: 2, cases: { "1": 3, "2": 1 }, passed: true, manifest_sha256: "e".repeat(64) } }), SHA).join()).toMatch(/sealed case 2/);
    expect(recordProblems(full({ sealed: { count: 0, cases: {}, passed: true, manifest_sha256: "e".repeat(64) } }), SHA).join()).toMatch(/sealed/);
    expect(recordProblems(full({ sealed: { count: 3, cases: { "1": 3, "2": 3 }, passed: true, manifest_sha256: "e".repeat(64) } }), SHA).join()).toMatch(/sealed/);
    expect(recordProblems(full({ k: 2, skills: { brief: { passed: true, cases: { "1": 2 } } }, sealed: { count: 1, cases: { "1": 2 }, passed: true, manifest_sha256: "e".repeat(64) } }), SHA).join()).toMatch(/k/);
  });

  it("rejects a bad approval: empty name, another sha, or on a failed check", () => {
    expect(recordProblems(full({ approval: { sha: SHA, by: " ", at: "t" } }), SHA).join()).toMatch(/approval/);
    expect(recordProblems(full({ approval: { sha: "b".repeat(40), by: "Tessa", at: "t" } }), SHA).join()).toMatch(/approval.*sha/);
    expect(recordProblems(full({ passed: false }), SHA).join()).toMatch(/approved/);
  });

  it("rejects a record filed under another sha and malformed JSON", () => {
    expect(recordProblems(full(), "b".repeat(40)).join()).toMatch(/file name/);
    expect(recordProblems({ sha: SHA }, SHA).length).toBeGreaterThan(0);
  });

  it("isApproved holds only when every rule holds", () => {
    const dir = tmp();
    writeRecord(dir, full());
    expect(isApproved(dir, SHA)).toBe(true);
    const bad = tmp();
    writeFileSync(join(bad, `${SHA}.json`), JSON.stringify(full({ approval: { sha: "b".repeat(40), by: "Tessa", at: "t" } })));
    expect(isApproved(bad, SHA)).toBe(false);
  });
});

describe("artemis verify", () => {
  it("passes an approved record whose trees match the commit", () => {
    const dir = tmp();
    writeRecord(dir, full());
    expect(verify(dir, SHA, git())).toEqual({ ok: true, problems: [] });
  });

  it("fails without approval, without a record, or when a tree differs from the commit", () => {
    const dir = tmp();
    writeRecord(dir, full({ approval: null }));
    expect(verify(dir, SHA, git()).problems.join()).toMatch(/not approved/);
    expect(verify(tmp(), SHA, git()).problems.join()).toMatch(/no release record/);
    const d2 = tmp();
    writeRecord(d2, full());
    expect(verify(d2, SHA, git({ tree: (_r, p) => (p === "skills" ? "9".repeat(40) : TREES[p as keyof typeof TREES] ?? null) })).problems.join()).toMatch(/skills/);
    expect(verify(d2, SHA, git({ tree: () => null })).problems.join()).toMatch(/not found/);
  });

  it("fails when a skill's cases differ from its evals at that commit, counting overrides' new cases", () => {
    const dir = tmp();
    writeRecord(dir, full());
    const withNew = git({
      show: (_r, path) =>
        path === "skills/brief/evals/evals.json"
          ? JSON.stringify({ skill_name: "brief", evals: [{ id: 1, prompt: "p" }, { id: 2, prompt: "q" }] })
          : path === "skills/brief/evals/quiver-overrides.json"
            ? JSON.stringify({ skill_name: "brief", new: [{ id: 3, prompt: "r" }] })
            : path === "src/config.ts"
              ? CONFIG
              : null,
    });
    expect(verify(dir, SHA, withNew).problems.join()).toMatch(/brief.*case 3/);
  });

  it("checks the sealed manifest's hash and count when the sealed cases are at hand", () => {
    const dir = tmp();
    writeRecord(dir, full());
    expect(verify(dir, SHA, git(), { sha256: "e".repeat(64), count: 2 }).ok).toBe(true);
    expect(verify(dir, SHA, git(), { sha256: "f".repeat(64), count: 2 }).problems.join()).toMatch(/sealed manifest/);
    expect(verify(dir, SHA, git(), { sha256: "e".repeat(64), count: 3 }).problems.join()).toMatch(/sealed/);
  });

  it("fails when the record does not cover every skill at that commit", () => {
    const dir = tmp();
    writeRecord(dir, full());
    const more = git({ files: () => ["skills/brief/SKILL.md", "skills/decisions/SKILL.md"] });
    expect(verify(dir, SHA, more).problems.join()).toMatch(/decisions/);
  });
});

describe("git status parsing", () => {
  it("reads porcelain -z: keeps leading spaces, ignores releases/, handles renames and odd names", () => {
    expect(parsePorcelainZ(" M releases/x.json\0")).toEqual([]);
    expect(parsePorcelainZ("?? releases/y.json\0 M skills/a b.md\0")).toEqual(["skills/a b.md"]);
    expect(parsePorcelainZ("R  skills/new.md\0skills/old.md\0")).toEqual(["skills/new.md", "skills/old.md"]);
    expect(parsePorcelainZ("R  releases/new.json\0skills/old.md\0")).toEqual(["skills/old.md"]);
    expect(parsePorcelainZ(' M skills/"quoted"\ttab.md\0')).toEqual(['skills/"quoted"\ttab.md']);
    expect(parsePorcelainZ("!! skills/x/.DS_Store\0!! fixtures/cache.json\0")).toEqual(["fixtures/cache.json"]);
    expect(parsePorcelainZ("")).toEqual([]);
  });
});

describe("realGit", () => {
  it("reports a modified record under releases/ as clean, other changes as dirty, and ignored files in evaluated folders", () => {
    const repo = tmp();
    const g = (...args: string[]): string => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
    g("init", "-q");
    g("config", "user.email", "t@example.com");
    g("config", "user.name", "T");
    for (const d of ["releases", "skills/a", "adapters", "fixtures"]) mkdirSync(join(repo, d), { recursive: true });
    writeFileSync(join(repo, "releases", "x.json"), "{}");
    writeFileSync(join(repo, "skills", "a", "SKILL.md"), "a");
    writeFileSync(join(repo, "adapters", "x.md"), "x");
    writeFileSync(join(repo, "fixtures", "f.json"), "{}");
    writeFileSync(join(repo, ".gitignore"), "skills/**/*.local\n");
    g("add", "-A");
    g("commit", "-q", "-m", "init");
    const git = realGit(repo);
    writeFileSync(join(repo, "releases", "x.json"), '{"a":1}');
    expect(git.dirty()).toEqual([]);
    writeFileSync(join(repo, "skills", "a", "SKILL.md"), "changed");
    expect(git.dirty()).toEqual(["skills/a/SKILL.md"]);
    g("checkout", "-q", "--", "skills");
    writeFileSync(join(repo, "skills", "a", "notes.local"), "hidden");
    expect(git.dirty()).toEqual([]);
    expect(git.changedIn(["skills", "adapters", "fixtures"])).toEqual(["skills/a/notes.local"]);
    expect(git.tree(git.head(), "skills")).toMatch(/^[0-9a-f]{40}$/);
    expect(git.tree(git.head(), "missing")).toBeNull();
  });
});

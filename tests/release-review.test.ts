// Review fixes for changed-only releases: the models a release ran, a forced write over a bootstrap
// base, the probe's sandbox flag and setup failures, and the base-chain checks in findBase and approve.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { EVALUATED } from "../src/release/git.ts";
import { permissionFlag, worktreeFingerprinter } from "../src/release/fingerprint.ts";
import { approve, approveBase, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { findBase, skillTrees } from "../src/release/scope.ts";
import { verify } from "../src/release/verify.ts";
import { fixedNow } from "./helpers.ts";
import { makeRepo, skill, type TestRepo } from "./release-repo.ts";

const ROOT = join(import.meta.dirname, "..");
const by = { by: "Tessa", reason: "Quiver already pins this commit", now: fixedNow("2026-12-04T10:00:00.000Z") };

/** A full, passing record for `sha`, unapproved unless `over` says otherwise. */
function fullRecord(repo: TestRepo, sha: string, over: Partial<ReleaseRecordInput> = {}): ReleaseRecordInput {
  const trees = Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(sha, p)!])) as ReleaseRecordInput["trees"];
  return {
    sha,
    created_at: "2026-12-04T11:00:00.000Z",
    k: 3,
    harness: "claude-code",
    scope: "all",
    trees,
    skill_trees: skillTrees(repo.git, sha),
    models: ["m"],
    tokens: { input: 1, output: 1 },
    cost_usd: 1,
    skills: { alpha: { passed: true, cases: { "1": 3, "2": 3 } }, beta: { passed: true, cases: { "1": 3 } }, gamma: { passed: true, cases: { "1": 3, "2": 3, "3": 3 } } },
    sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) },
    passed: true,
    approval: null,
    ...over,
  };
}

describe("the models a release ran (review M2)", () => {
  it("approve and verify accept the commit's default models and refuse overrides", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    writeRecord(dir, fullRecord(repo, repo.first, { configured_models: { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" } }));
    expect(approve(dir, repo.first, { by: "Tessa", git: repo.git }).approval?.by).toBe("Tessa");
    expect(verify(dir, repo.first, repo.git).problems.join()).not.toMatch(/draft/);

    const next = repo.commit({ "README.md": "two\n" });
    writeRecord(dir, fullRecord(repo, next, { configured_models: { draft: "gpt-9", judge: "claude-haiku-5-5" } }));
    expect(() => approve(dir, next, { by: "Tessa", git: repo.git })).toThrow(/ran draft gpt-9 .* defaults at that commit are claude-sonnet-5-5/);
    writeRecord(dir, fullRecord(repo, next, { configured_models: { draft: "gpt-9", judge: "claude-haiku-5-5" }, approval: { sha: next, by: "Tessa", at: "2026-12-04T12:00:00.000Z" } }), { force: true });
    expect(verify(dir, next, repo.git).problems.join()).toMatch(/ran draft gpt-9/);
  });
});

describe("a forced write over a bootstrap base (review M3)", () => {
  it("is refused, so --force cannot erase the base's approval", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    approveBase(dir, repo.git, repo.first, by);
    expect(() => writeRecord(dir, fullRecord(repo, repo.first), { force: true })).toThrow(/bootstrap base.*even with --force/);
    expect(JSON.parse(readFileSync(join(dir, `${repo.first}.json`), "utf8")).kind).toBe("bootstrap-base");
  });
});

describe("the probe sandbox (review M6)", () => {
  it("uses the permission flag the running Node knows", () => {
    expect(permissionFlag("22.18.0")).toBe("--experimental-permission");
    expect(permissionFlag("23.4.1")).toBe("--experimental-permission");
    expect(permissionFlag("23.5.0")).toBe("--permission");
    expect(permissionFlag("24.2.0")).toBe("--permission");
  });

  it("reports a failed probe setup and leaves no worktree behind", () => {
    const probe: Record<string, string> = {};
    const walk = (d: string): void => {
      for (const name of readdirSync(d)) {
        const abs = join(d, name);
        if (statSync(abs).isDirectory()) walk(abs);
        else probe[relative(ROOT, abs)] = readFileSync(abs, "utf8");
      }
    };
    walk(join(ROOT, "src", "release", "probe"));
    // A committed file named node_modules: the probe cannot link node_modules in its worktree.
    const repo = makeRepo({ ...probe, "node_modules": "not a folder\n", "skills/alpha/SKILL.md": skill("alpha", "none") });
    const res = worktreeFingerprinter(repo.dir)(repo.first);
    expect(res.ok ? "ok" : res.reason).toMatch(/could not set up the probe in the worktree/);
    expect(execFileSync("git", ["worktree", "list"], { cwd: repo.dir, encoding: "utf8" }).trim().split("\n")).toHaveLength(1);
  });
});

describe("the workflows (review M1, LOW)", () => {
  const evals = readFileSync(join(ROOT, ".github", "workflows", "evals.yml"), "utf8");
  const ci = readFileSync(join(ROOT, ".github", "workflows", "ci.yml"), "utf8");

  it("runs a full release when no skill is named: the shallow checkout has no base", () => {
    expect(evals).toMatch(/only="--full"\n\s*if \[ -n "\$SKILL" \]; then only="--skills \$SKILL"; fi/);
    expect(evals).toMatch(/release --k 3 --yes --harness gateway --sealed "\$file" \$only/);
  });

  it("pins Node to the lowest version package.json allows", () => {
    const engines = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { engines: { node: string } }).engines.node;
    const pinned = engines.replace(/^>=/, "").split(".").concat("0", "0").slice(0, 3).join(".");
    for (const wf of [evals, ci]) expect([...wf.matchAll(/node-version: (\S+)/g)].map((m) => m[1])).toEqual([pinned]);
  });
});

describe("base-chain checks (review LOW)", () => {
  function brokenBase(): { repo: TestRepo & { first: string }; dir: string; head: string } {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    approveBase(dir, repo.git, repo.first, by);
    const file = join(dir, `${repo.first}.json`);
    const raw = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...raw, skill_trees: { ...raw.skill_trees, beta: "9".repeat(40) } }));
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    return { repo, dir, head };
  }

  it("findBase skips a base whose trees do not match its commit", () => {
    const { repo, dir, head } = brokenBase();
    expect(findBase(dir, repo.git, head)).toBeNull();
  });

  it("approve refuses a record whose base's trees do not match its commit", () => {
    const { repo, dir, head } = brokenBase();
    const trees = Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(head, p)!])) as ReleaseRecordInput["trees"];
    writeRecord(dir, { ...fullRecord(repo, head), trees, scope: "changed", base: repo.first, changed_skills: ["beta"], skills: { beta: { passed: true, cases: { "1": 3 } } }, sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64), run: [1], sample: 0 } });
    expect(() => approve(dir, head, { by: "Tessa", git: repo.git })).toThrow(/base [0-9a-f]{7}: .*skills\/beta tree/);
  });
});

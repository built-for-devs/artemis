import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ConfigError } from "../src/errors.ts";
import type { Harness } from "../src/harness.ts";
import { EVALUATED } from "../src/release/git.ts";
import { approve, approveBase, formatStatus, isApproved, isApprovedBase, readRecord, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { recordProblems } from "../src/release/rules.ts";
import { release } from "../src/release/run.ts";
import { adapterCategories, findBase, selectAffected, skillTrees } from "../src/release/scope.ts";
import { selectSealed, type SealedCase } from "../src/release/sealed.ts";
import { verify, verifyBootstrapBase } from "../src/release/verify.ts";
import { fixedNow } from "./helpers.ts";
import { adapter, GATED_FILES, makeRepo, skill, STUB_PROBE_SHA256, stubFingerprinter, type TestRepo } from "./release-repo.ts";

// Real git commits are slow on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const by = { by: "Tessa", reason: "Quiver already pins this commit", now: fixedNow("2026-12-04T10:00:00.000Z") };

/** A passing harness: every case of every run passes. */
const passing: Harness = async (_skill, cases) => {
  const list = cases ?? [];
  return { cases: list.map((c) => ({ id: c.id, results: c.assertions.map((assertion) => ({ assertion, pass: true, reason: "ok" })) })), receipt: { models: ["claude-sonnet-5-5", "claude-haiku-5-5"], inputTokens: 10, outputTokens: 1, costUsd: 0.1 } };
};

/** Runs a skill's own evals as read from the repo at HEAD. */
function repoHarness(repo: TestRepo): Harness {
  return async (skillName, cases) => {
    if (cases) return passing(skillName, cases);
    const text = repo.git.show(repo.git.head(), `skills/${skillName}/evals/evals.json`) ?? '{"evals":[]}';
    const ids = (JSON.parse(text) as { evals: { id: number }[] }).evals.map((e) => e.id);
    return passing(skillName, ids.map((id) => ({ id, prompt: "p", expected_output: "", assertions: ["a"], files: [] })));
  };
}

const sealedSet = (skills: string[]): SealedCase[] => skills.map((s, i) => ({ number: i + 1, skill: s, prompt: `secret ${i}`, assertions: ["x"], expected_output: "" }));

/** A changed-only record for `sha` against `base`, as `artemis release` would write it, approved. */
function changedRecord(repo: TestRepo, sha: string, base: string, changed: string[], over: Partial<ReleaseRecordInput> = {}): ReleaseRecordInput {
  const trees = Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(sha, p)!])) as ReleaseRecordInput["trees"];
  const cases: Record<string, Record<string, number>> = { alpha: { "1": 3, "2": 3 }, beta: { "1": 3 }, gamma: { "1": 3, "2": 3, "3": 3 }, delta: { "1": 3 } };
  return {
    sha,
    created_at: "2026-12-04T11:00:00.000Z",
    k: 3,
    harness: "claude-code",
    scope: "changed",
    base,
    changed_skills: changed,
    trees,
    skill_trees: skillTrees(repo.git, sha),
    fingerprints: (stubFingerprinter(repo)(sha) as { skills: Record<string, string> }).skills,
    probe: { version: 3, sha256: STUB_PROBE_SHA256, commit: sha },
    configured_models: { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" },
    models: ["claude-sonnet-5-5", "claude-haiku-5-5"],
    tokens: { input: 1, output: 1 },
    cost_usd: 1,
    skills: Object.fromEntries(changed.map((s) => [s, { passed: true, cases: cases[s] ?? {} }])),
    sealed: { count: 4, cases: { "2": 3 }, passed: true, manifest_sha256: "e".repeat(64), run: [2], sample: 1 },
    passed: true,
    approval: { sha, by: "Tessa", at: "2026-12-04T12:00:00.000Z" },
    ...over,
  };
}

const MODELS = { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" };

describe("affected-skill selection", () => {
  it("picks skills whose own folder changed, and new skills", () => {
    const repo = makeRepo();
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2"), "skills/delta/SKILL.md": skill("delta", "none"), "README.md": "docs only\n" });
    const sel = selectAffected(repo.git, repo.first, head);
    expect(sel.full).toEqual([]);
    expect(sel.skills).toEqual(["beta", "delta"]);
    expect(sel.why).toEqual({ beta: ["its folder changed"], delta: ["new skill"] });
    expect(sel.all).toEqual(["alpha", "beta", "delta", "gamma"]);
  });

  it("picks every skill that uses a changed adapter's category", () => {
    const repo = makeRepo();
    const head = repo.commit({ "adapters/analytics-ga4/SKILL.md": adapter("analytics-ga4", "analytics", "2") });
    const sel = selectAffected(repo.git, repo.first, head);
    expect(sel.full).toEqual([]);
    expect(sel.skills).toEqual(["alpha"]);
    expect(sel.why["alpha"]![0]).toMatch(/changed analytics adapter \(analytics-ga4\)/);
    // A new adapter in a category, and a removed one, affect that category's users too.
    const crm = repo.commit({ "adapters/crm-hubspot/SKILL.md": null, "adapters/crm-attio/SKILL.md": adapter("crm-attio", "crm") });
    expect(selectAffected(repo.git, head, crm).skills).toEqual(["gamma"]);
    // The adapter template is copied to Quiver but read by no eval.
    const tpl = repo.commit({ "adapters/_template/README.md": "changed\n" });
    expect(selectAffected(repo.git, crm, tpl)).toMatchObject({ full: [], skills: [] });
  });

  it("forces a full release when the conventions change", () => {
    const repo = makeRepo();
    const head = repo.commit({ "skills/conventions/SKILL.md": skill("conventions", "none", "2"), "skills/beta/SKILL.md": skill("beta", "none", "2") });
    const sel = selectAffected(repo.git, repo.first, head);
    expect(sel.full).toEqual(["the conventions (skills/conventions/) changed: skills/conventions/SKILL.md"]);
  });

  it("forces a full release when the fixtures or the skill template change", () => {
    const repo = makeRepo();
    const fx = repo.commit({ "fixtures/workspace/context.json": '{"changed":true}\n' });
    expect(selectAffected(repo.git, repo.first, fx).full.join()).toMatch(/fixture workspace \(fixtures\/\) changed: fixtures\/workspace\/context.json/);
    const tpl = repo.commit({ "skills/_template/README.md": "changed\n" });
    expect(selectAffected(repo.git, fx, tpl).full.join()).toMatch(/skill template/);
  });

  it("forces a full release when eval or grader code or a default model changes, not for docs or release code", () => {
    const repo = makeRepo();
    const docs = repo.commit({ "scripts/claude-code-eval/README.md": "# new docs\n", "src/release/run.ts": "export const r = 2;\n", "README.md": "x\n" });
    expect(selectAffected(repo.git, repo.first, docs)).toMatchObject({ full: [], skills: [] });
    const harness = repo.commit({ "scripts/claude-code-eval/run.ts": "export const c = 2;\n" });
    expect(selectAffected(repo.git, docs, harness).full.join()).toMatch(/Claude Code eval harness/);
    const grader = repo.commit({ "src/eval/index.ts": "export const x = 2;\n" });
    expect(selectAffected(repo.git, harness, grader).full.join()).toMatch(/eval harness or grader \(src\/\) changed: src\/eval\/index.ts/);
    const model = repo.commit({ "src/config.ts": 'export const DEFAULTS = {\n  draft: "claude-sonnet-6",\n  judge: "claude-haiku-5-5",\n};\n' });
    expect(selectAffected(repo.git, grader, model).full).toContain("the default draft model changed (claude-sonnet-5-5 to claude-sonnet-6)");
  });

  it("reads adapter categories from a skill's frontmatter", () => {
    expect(adapterCategories(skill("x", "analytics (optional), treg (optional)"))).toEqual(["analytics", "treg"]);
    expect(adapterCategories(skill("x", "none"))).toEqual([]);
    expect(adapterCategories(null)).toEqual([]);
  });

  it("refuses a base the clone does not have", () => {
    const repo = makeRepo();
    expect(() => selectAffected(repo.git, "1".repeat(40), repo.first)).toThrow(/not in this clone/);
  });
});

describe("approve-base", () => {
  it("writes a bootstrap base that serves as a base but never ships", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    const rec = approveBase(dir, repo.git, repo.first.slice(0, 10), { ...by, fingerprinter: stubFingerprinter(repo) });
    expect(rec).toMatchObject({ kind: "bootstrap-base", sha: repo.first, reason: by.reason, approval: { sha: repo.first, by: "Tessa", at: "2026-12-04T10:00:00.000Z" } });
    expect(Object.keys(rec.skill_trees)).toEqual(["_template", "alpha", "beta", "conventions", "gamma"]);
    expect(recordProblems(JSON.parse(readFileSync(join(dir, `${repo.first}.json`), "utf8")), repo.first)).toEqual([]);
    expect(isApprovedBase(dir, repo.first)).toBe(true);
    expect(isApproved(dir, repo.first)).toBe(false);
    expect(verifyBootstrapBase(dir, repo.first, repo.git)).toEqual({ ok: true, problems: [] });
    expect(verify(dir, repo.first, repo.git).problems.join()).toMatch(/bootstrap base.*never ships/);
    expect(formatStatus(readRecord(dir, repo.first), repo.first)).toMatch(/bootstrap base accepted by Tessa.*does not ship/);
    expect(() => approve(dir, repo.first, { by: "Tessa" })).toThrow(/bootstrap base/);
    expect(() => approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo) })).toThrow(/already has a record/);
    expect(() => writeRecord(dir, changedRecord(repo, repo.first, "b".repeat(40), []))).toThrow(/bootstrap base/);
  });

  it("refuses a missing name, reason or commit", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    expect(() => approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo), by: " " })).toThrow(/--by/);
    expect(() => approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo), reason: "" })).toThrow(/--reason/);
    expect(() => approveBase(dir, repo.git, "1".repeat(40), { ...by, fingerprinter: stubFingerprinter(repo) })).toThrow(ConfigError);
  });

  it("fails verification when its trees do not match the commit", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo) });
    const file = join(dir, `${repo.first}.json`);
    const raw = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...raw, skill_trees: { ...raw.skill_trees, beta: "9".repeat(40) } }));
    expect(verifyBootstrapBase(dir, repo.first, repo.git).problems.join()).toMatch(/skills\/beta tree/);
  });
});

describe("changed-only record rules", () => {
  const repo = makeRepo();
  const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
  const good = changedRecord(repo, head, repo.first, ["beta"]);

  it("accepts a passing changed-only record", () => {
    expect(recordProblems(good, head)).toEqual([]);
  });

  it("needs a base, changed_skills and skill_trees", () => {
    expect(recordProblems({ ...good, base: undefined }, head).join()).toMatch(/no base/);
    expect(recordProblems({ ...good, base: head }, head).join()).toMatch(/own sha/);
    expect(recordProblems({ ...good, changed_skills: undefined }, head).join()).toMatch(/no changed_skills/);
    expect(recordProblems({ ...good, skill_trees: undefined }, head).join()).toMatch(/no skill_trees/);
    expect(recordProblems({ ...good, scope: "all" }, head).join()).toMatch(/changed_skills is set/);
  });

  it("needs results for exactly the changed skills, k/k", () => {
    expect(recordProblems({ ...good, changed_skills: ["alpha", "beta"] }, head).join()).toMatch(/alpha have no results/);
    expect(recordProblems({ ...good, changed_skills: [] }, head).join()).toMatch(/results for beta, which changed_skills does not list/);
    expect(recordProblems({ ...good, skills: { beta: { passed: true, cases: { "1": 2 } } } }, head).join()).toMatch(/beta case 1 passed 2\/3/);
    // No changed skill is allowed: only the sealed sample ran.
    expect(recordProblems({ ...good, changed_skills: [], skills: {} }, head)).toEqual([]);
  });

  it("needs sealed results for exactly the cases it ran", () => {
    const sealed = good.sealed;
    expect(recordProblems({ ...good, sealed: { ...sealed, run: [] , cases: {} } }, head).join()).toMatch(/no sealed cases ran/);
    expect(recordProblems({ ...good, sealed: { ...sealed, run: [2, 3] } }, head).join()).toMatch(/sealed case\(s\) 3 have no result/);
    expect(recordProblems({ ...good, sealed: { ...sealed, cases: { "2": 3, "4": 3 } } }, head).join()).toMatch(/case\(s\) 4, which sealed.run does not list/);
    expect(recordProblems({ ...good, sealed: { ...sealed, run: [9], cases: { "9": 3 } } }, head).join()).toMatch(/beyond the 4/);
  });

  it("keeps full records valid", () => {
    const full = { ...good, scope: "all" as const, base: undefined, changed_skills: undefined, skill_trees: undefined, skills: { beta: { passed: true, cases: { "1": 3 } } }, sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) } };
    expect(recordProblems(full, head)).toEqual([]);
  });
});

describe("verify a changed-only record", () => {
  function setup(): { repo: TestRepo & { first: string }; dir: string; head: string } {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo) });
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    return { repo, dir, head };
  }

  it("accepts a correct record whose base is an approved bootstrap base", () => {
    const { repo, dir, head } = setup();
    writeRecord(dir, changedRecord(repo, head, repo.first, ["beta"]));
    expect(verify(dir, head, repo.git)).toEqual({ ok: true, problems: [] });
    expect(isApproved(dir, head)).toBe(true);
  });

  it("follows a chain of changed-only releases back to the bootstrap base", () => {
    const { repo, dir, head } = setup();
    writeRecord(dir, changedRecord(repo, head, repo.first, ["beta"]));
    const next = repo.commit({ "adapters/crm-hubspot/SKILL.md": adapter("crm-hubspot", "crm", "2") });
    expect(findBase(dir, repo.git, next)).toBe(head);
    writeRecord(dir, changedRecord(repo, next, head, ["gamma"]));
    expect(verify(dir, next, repo.git)).toEqual({ ok: true, problems: [] });
    // Breaking the middle record breaks the chain.
    const file = join(dir, `${head}.json`);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), approval: null }));
    expect(verify(dir, next, repo.git).problems.join()).toMatch(/base [0-9a-f]{7}: .*not approved/);
  });

  it("rejects a record whose unchanged skill actually differs from the base", () => {
    const { repo, dir, head } = setup();
    writeRecord(dir, changedRecord(repo, head, repo.first, [], { skills: {} }));
    const problems = verify(dir, head, repo.git).problems.join("\n");
    expect(problems).toMatch(/changed since base [0-9a-f]{7} but not run: beta/);
    expect(problems).toMatch(/skills\/beta is not run by this record but differs from base/);
  });

  it("rejects a record whose base is not approved", () => {
    const repo = makeRepo();
    const dir = join(repo.dir, "releases");
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    writeRecord(dir, changedRecord(repo, head, repo.first, ["beta"]));
    expect(verify(dir, head, repo.git).problems.join()).toMatch(/base [0-9a-f]{40}: no release record/);
    expect(() => approve(dir, head, { by: "Tessa", force: true })).toThrow(/base of/);
    // An unapproved full record is not a base either.
    writeRecord(dir, { ...changedRecord(repo, repo.first, "b".repeat(40), []), scope: "all", base: undefined, changed_skills: undefined, skills: { alpha: { passed: true, cases: { "1": 3, "2": 3 } } }, sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) }, approval: null });
    expect(verify(dir, head, repo.git).problems.join()).toMatch(/base [0-9a-f]{7}: .*is not approved/);
  });

  it("rejects a changed-only record when a shared input changed", () => {
    const { repo, dir } = setup();
    const head = repo.commit({ "skills/conventions/SKILL.md": skill("conventions", "none", "2") });
    writeRecord(dir, changedRecord(repo, head, repo.first, []));
    expect(verify(dir, head, repo.git).problems.join()).toMatch(/conventions .* needs a full release \(artemis release --full\)/);
  });

  it("checks the sealed pick when the sealed cases are at hand", () => {
    const { repo, dir, head } = setup();
    const set = sealedSet(["alpha", "beta", "gamma", "alpha"]);
    const run = selectSealed(set, ["beta"], 1, head);
    writeRecord(dir, changedRecord(repo, head, repo.first, ["beta"], { sealed: { count: 4, cases: Object.fromEntries(run.map((n) => [String(n), 3])), passed: true, manifest_sha256: "e".repeat(64), run, sample: 1 } }));
    expect(verify(dir, head, repo.git, { sha256: "e".repeat(64), count: 4, cases: set }).ok).toBe(true);
    const other = set.map((c) => c.number).find((n) => !run.includes(n))!;
    writeRecord(dir, changedRecord(repo, head, repo.first, ["beta"], { sealed: { count: 4, cases: { [String(other)]: 3 }, passed: true, manifest_sha256: "e".repeat(64), run: [other], sample: 1 } }), { force: true });
    expect(verify(dir, head, repo.git, { sha256: "e".repeat(64), count: 4, cases: set }).problems.join()).toMatch(/ran sealed case/);
  });
});

describe("sealed subset", () => {
  const set = sealedSet(["alpha", "beta", "gamma", "alpha", "beta", "gamma", "delta", "delta"]);

  it("runs every case of the changed skills plus a fixed sample of the rest", () => {
    const pick = selectSealed(set, ["beta"], 3, "a".repeat(40));
    expect(pick).toEqual(expect.arrayContaining([2, 5]));
    expect(pick).toHaveLength(5);
    expect(selectSealed(set, ["beta"], 3, "a".repeat(40))).toEqual(pick);
    expect([...pick].sort((a, b) => a - b)).toEqual(pick);
  });

  it("depends on the sha, caps the sample at what is left, and allows no sample", () => {
    const picks = new Set(["a", "b", "c", "d", "e", "f"].map((ch) => selectSealed(set, [], 2, ch.repeat(40)).join()));
    expect(picks.size).toBeGreaterThan(1);
    expect(selectSealed(set, ["beta"], 0, "a".repeat(40))).toEqual([2, 5]);
    expect(selectSealed(set, [], 100, "a".repeat(40))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("release, changed-only", () => {
  it("runs only the changed skills and the picked sealed cases, and records scope, base and trees", async () => {
    const repo = makeRepo(GATED_FILES);
    const dir = join(repo.dir, "releases");
    approveBase(dir, repo.git, repo.first, { ...by, fingerprinter: stubFingerprinter(repo) });
    const head = repo.commit({ "skills/beta/SKILL.md": skill("beta", "none", "2") });
    const sealed = sealedSet(["alpha", "beta", "gamma", "alpha"]);
    const run = selectSealed(sealed, ["beta"], 5, head);
    const lines: string[] = [];
    const prints = stubFingerprinter(repo)(head) as { skills: Record<string, string>; probe: { version: number; sha256: string; commit: string } };
    const common = { git: repo.git, harness: repoHarness(repo), harnessName: "claude-code" as const, skills: ["beta"], scope: "changed" as const, base: repo.first, sealed, sealedRun: run, sealedSample: 5, k: 3, recordsDir: dir, changedScope: { changed_skills: ["beta"], sample_skills: [], shared_changes: [], carried_over: [], never_tested: ["alpha", "gamma"] }, configuredModels: { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" } };
    // Without fingerprints, a changed-only release has nothing verify can trust; it refuses before running.
    await expect(release({ ...common, out: () => undefined })).rejects.toThrow(/changed-only release needs eval fingerprints.*--full/);
    const record = await release({ ...common, fingerprints: prints.skills, probe: prints.probe, out: (l) => lines.push(l) });
    expect(record).toMatchObject({ scope: "changed", base: repo.first, changed_skills: ["beta"], passed: true, rule: 2, skills: { beta: { passed: true, cases: { "1": { passed: true, safety: [], runs: ["+", "+", "+"] } } } } });
    expect(record.sealed).toMatchObject({ count: 4, run, sample: 5 });
    expect(Object.keys(record.sealed.cases).map(Number)).toEqual(run);
    expect(record.skill_trees?.["beta"]).toBe(repo.git.tree(head, "skills/beta"));
    expect(lines.join("\n")).not.toContain("secret");
    approve(dir, head, { by: "Tessa" });
    expect(verify(dir, head, repo.git, { sha256: record.sealed.manifest_sha256, count: 4, cases: sealed }, stubFingerprinter(repo))).toEqual({ ok: true, problems: [] });
  });

  it("refuses a changed-only release with no base", async () => {
    const repo = makeRepo(GATED_FILES);
    await expect(release({ configuredModels: MODELS, git: repo.git, harness: passing, harnessName: "gateway", skills: [], scope: "changed", sealed: sealedSet(["alpha"]), k: 3, recordsDir: join(repo.dir, "releases"), out: () => undefined })).rejects.toThrow(/needs a base/);
  });
});

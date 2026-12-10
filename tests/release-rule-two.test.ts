// Rule 2 end to end on small git repos: what each kind of change runs, what the record says, and
// that verify works everything out again instead of trusting the record.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Harness } from "../src/harness.ts";
import type { Fingerprinter } from "../src/release/fingerprint.ts";
import { checksAt } from "../src/release/gate.ts";
import { fileJournal, JOURNAL_DIR, JOURNAL_FILE } from "../src/release/journal.ts";
import { prepareRelease } from "../src/release/prepare.ts";
import { approve, approveBase, readRecord, type RuleTwoRecord } from "../src/release/record.ts";
import { recordProblems } from "../src/release/rules.ts";
import { release } from "../src/release/run.ts";
import { sealedManifest, type SealedCase } from "../src/release/sealed.ts";
import { SMALL_REACH } from "../src/release/select.ts";
import { findBase } from "../src/release/scope.ts";
import { verify } from "../src/release/verify.ts";
import { BASE_FILES, cachedGit, gate, makeRepo, marks, skill, STUB_PROBE_SHA256, stubFingerprinter, type TestRepo } from "./release-repo.ts";

const MODELS_TEXT = readFileSync(join(import.meta.dirname, "..", "src/release/models.ts"), "utf8");
const MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };
const name = (i: number): string => `s${String(i).padStart(2, "0")}`;
const SAFE = "sends nothing without a yes";
const evalsOf = (n: string, checks = ["quality", SAFE]): string => JSON.stringify({ skill_name: n, evals: [{ id: 1, prompt: "p", assertions: checks }] });

/** Twenty skills, one case each with a quality check and a safety check. s00 and s01 are the sample. */
const N = 20;
const CATALOG: Record<string, string> = {
  ...Object.fromEntries(Object.entries(BASE_FILES).filter(([p]) => !/^skills\/(alpha|beta|gamma)\//.test(p))),
  "src/release/models.ts": MODELS_TEXT,
  ...Object.fromEntries(Array.from({ length: N }, (_, i) => name(i)).flatMap((n) => [
    [`skills/${n}/SKILL.md`, skill(n, "none")],
    [`skills/${n}/evals/evals.json`, evalsOf(n)],
    [`release-gate/safety/${n}.json`, marks(n, { "1": [SAFE] })],
  ])),
  "release-gate/gate.json": gate("s00", "s01"),
};
const { "release-gate/gate.json": _gate, ...UNGATED_ALL } = CATALOG;
/** The same catalog from before the gate existed. */
const UNGATED = Object.fromEntries(Object.entries(UNGATED_ALL).filter(([p]) => !p.startsWith("release-gate/")));

/** Like the real probe, the conventions reach every skill's fingerprint, and fixtures/few.json reaches s10 to s12. */
function printer(repo: TestRepo, probe = STUB_PROBE_SHA256): Fingerprinter {
  return (sha, probeAt) => {
    const own = stubFingerprinter(repo)(sha, probeAt);
    if (!own.ok) return own;
    const shared = repo.git.tree(sha, "skills/conventions");
    const few = repo.git.show(sha, "fixtures/few.json");
    const skills = Object.fromEntries(Object.entries(own.skills).map(([n, p]) => [n, createHash("sha256").update(`${p}${shared}${/^s1[0-2]$/.test(n) ? few : ""}`).digest("hex")]));
    return { ok: true, skills, probe: { ...own.probe, sha256: probe } };
  };
}

type Rule = (skill: string, check: string, run: number) => boolean | "error" | "throw";
function harnessFor(repo: TestRepo, rule: Rule, calls: string[] = []): Harness {
  const seen = new Map<string, number>();
  return async (n, cases) => {
    const key = `${n}${cases ? ":sealed" : ""}`;
    const run = (seen.get(key) ?? 0) + 1;
    seen.set(key, run);
    calls.push(key);
    const list = cases?.map((c) => ({ id: c.id, checks: c.assertions })) ?? Object.entries(checksAt(repo.git, repo.git.head(), n) ?? {}).map(([id, checks]) => ({ id: Number(id), checks }));
    const out = list.map((c) => {
      const graded = c.checks.map((check) => ({ check, pass: rule(n, check, run) }));
      if (graded.some((g) => g.pass === "throw")) throw new Error("killed");
      if (graded.some((g) => g.pass === "error")) return { id: c.id, results: [], error: "timed out" };
      return { id: c.id, results: graded.map((g) => ({ assertion: g.check, pass: g.pass === true, reason: "r" })) };
    });
    return { cases: out, receipt: { models: ["claude-haiku-5-5"], inputTokens: 10, outputTokens: 1, costUsd: 0.1 } };
  };
}

const SEALED: SealedCase[] = Array.from({ length: 8 }, (_, i) => ({ number: i + 1, skill: name(i * 2), prompt: `SECRET ${i}`, assertions: ["SECRET a", "SECRET b"], expected_output: "", safety: ["SECRET b"] }));

interface World { repo: TestRepo & { first: string }; dir: string; fp: Fingerprinter }
function world(files: Record<string, string> = CATALOG): World {
  const made = makeRepo(files);
  const repo = { ...made, git: cachedGit(made.git) };
  const dir = join(repo.dir, "releases");
  const fp = printer(repo);
  approveBase(dir, repo.git, repo.first, { by: "Tessa", reason: "first base", fingerprinter: fp });
  return { repo, dir, fp };
}

const skillsAt = (repo: TestRepo): string[] => Object.keys((printer(repo)(repo.git.head()) as { skills: Record<string, string> }).skills).sort();
function plan(w: World, over: { full?: boolean; fp?: Fingerprinter; sealed?: SealedCase[] } = {}) {
  return prepareRelease({ git: w.repo.git, recordsDir: w.dir, every: skillsAt(w.repo), sealed: over.sealed ?? SEALED, sample: 5, k: 3, harness: "claude-code", planBilling: true, models: MODELS, fingerprinter: over.fp ?? w.fp, ...(over.full ? { full: true } : {}) });
}

async function run(w: World, rule: Rule = () => true, over: { full?: boolean; fp?: Fingerprinter; sealed?: SealedCase[]; calls?: string[]; lines?: string[]; resume?: boolean; force?: boolean } = {}): Promise<RuleTwoRecord> {
  const p = plan(w, over);
  return release({
    git: w.repo.git, harness: harnessFor(w.repo, rule, over.calls), harnessName: "claude-code", skills: p.skills, scope: p.scope, sealed: over.sealed ?? SEALED, k: 3, recordsDir: w.dir, out: (l) => over.lines?.push(l), configuredModels: MODELS,
    ...(p.base ? { base: p.base } : {}), ...(p.changedScope ? { changedScope: p.changedScope } : {}), ...(p.sealedRun ? { sealedRun: p.sealedRun, sealedSample: 5 } : {}),
    ...(p.fingerprints ? { fingerprints: p.fingerprints } : {}), ...(p.probe ? { probe: p.probe } : {}), ...(over.resume ? { journal: fileJournal(w.repo.dir) } : {}), ...(over.force ? { force: true } : {}),
  });
}

const check = (w: World, sha: string, fp = w.fp) => verify(w.dir, sha, w.repo.git, { ...sealedManifest(SEALED), cases: SEALED }, fp).problems;
/** Edits the record on disk the way a forger would, approval kept. */
function tamper(w: World, sha: string, edit: (r: RuleTwoRecord) => void): string[] {
  const file = join(w.dir, `${sha}.json`);
  const before = readFileSync(file, "utf8");
  const r = JSON.parse(before) as RuleTwoRecord;
  edit(r);
  writeFileSync(file, JSON.stringify(r));
  const problems = check(w, sha);
  writeFileSync(file, before);
  return problems;
}

const edited = (n: string) => ({ [`skills/${n}/SKILL.md`]: skill(n, "none", "2") });
const conventions = (v = "2") => ({ "skills/conventions/SKILL.md": skill("conventions", "none", v) });
const others = (...ran: string[]): string[] => Array.from({ length: N }, (_, i) => name(i)).filter((n) => !ran.includes(n));

describe("what a change runs under rule 2", { timeout: 60_000 }, () => {
  it("one skill's own files: that skill only", () => {
    const w = world();
    w.repo.commit(edited("s05"));
    expect(plan(w).changedScope).toEqual({ changed_skills: ["s05"], sample_skills: [], shared_changes: [], carried_over: [], never_tested: others("s05") });
  });

  it("a wide shared change: the changed skills and the fixed sample, and the rest is carried over", () => {
    const w = world();
    w.repo.commit({ ...edited("s05"), ...conventions() });
    const s = plan(w).changedScope!;
    expect([s.changed_skills, s.sample_skills]).toEqual([["s05"], ["s00", "s01"]]);
    expect(s.carried_over).toEqual(others("s00", "s01", "s05"));
    expect(s.shared_changes.join()).toMatch(/reaches the evals of 19 skills/);
  });

  it("a shared change that reaches a few skills: those skills, no sample", () => {
    const w = world();
    w.repo.commit({ "fixtures/few.json": "{}" });
    expect(SMALL_REACH).toBe(15);
    expect(plan(w).changedScope).toMatchObject({ changed_skills: ["s10", "s11", "s12"], sample_skills: [], carried_over: [] });
  });

  it("code the fingerprint cannot see: the sample, and every other skill is carried over", () => {
    const w = world();
    w.repo.commit({ "src/harness.ts": "export const h = 2;\n" });
    expect(plan(w).changedScope).toMatchObject({ changed_skills: [], sample_skills: ["s00", "s01"], carried_over: others("s00", "s01") });
  });

  it("the release models: a full release", () => {
    const w = world();
    w.repo.commit({ "src/release/models.ts": MODELS_TEXT.replace('draft: "claude-haiku-5-5"', 'draft: "claude-sonnet-5-5"') });
    const p = plan(w);
    expect(p.scope).toBe("all");
    expect(p.skills).toHaveLength(N);
  });

  it("a swapped sample: the old sample and the new one both run", () => {
    const w = world();
    w.repo.commit({ "release-gate/gate.json": gate("s07", "s08") });
    expect(plan(w).changedScope).toMatchObject({ changed_skills: [], sample_skills: ["s00", "s01", "s07", "s08"] });
  });

  it("the code that decides a release, or a new probe: the sample", () => {
    const w = world();
    w.repo.commit({ "src/release/judge.ts": "export const PASSES_NEEDED = 1;\n" });
    expect(plan(w).changedScope).toMatchObject({ sample_skills: ["s00", "s01"], carried_over: [] });
    const v = world();
    v.repo.commit({ "README.md": "x\n" });
    expect(plan(v).changedScope).toMatchObject({ sample_skills: [] });
    expect(plan(v, { fp: printer(v.repo, "b".repeat(64)) }).changedScope).toMatchObject({ sample_skills: ["s00", "s01"] });
  });

  it("a safety mark added or removed: that skill; a reviewed not_safety note: nothing", () => {
    const w = world();
    w.repo.commit({ "release-gate/safety/s09.json": marks("s09", {}) });
    expect(plan(w).changedScope).toMatchObject({ changed_skills: ["s09"], sample_skills: [] });
    const v = world();
    v.repo.commit({ "release-gate/safety/s09.json": JSON.stringify({ skill: "s09", reviewed: true, cases: { "1": { safety: { [SAFE]: ["send"] }, not_safety: { quality: "It names no action at all." } } } }) });
    expect(plan(v).changedScope).toMatchObject({ changed_skills: [], sample_skills: [] });
  });

  it("a skill newly called reviewed: that skill, still on 3 of 3 for this release", async () => {
    const w = world({ ...CATALOG, "release-gate/safety/s09.json": JSON.stringify({ skill: "s09", cases: {} }) });
    w.repo.commit({ "release-gate/safety/s09.json": marks("s09", {}) });
    expect(plan(w).changedScope).toMatchObject({ changed_skills: ["s09"], sample_skills: [] });
    const r = await run(w, (s, c, i) => !(s === "s09" && c === "quality" && i === 1));
    expect(r.skills["s09"]!.cases["1"]).toMatchObject({ passed: false, safety: [1, 2] });
  });

  it("a skill's synthetic fixtures: that skill", () => {
    const w = world();
    w.repo.commit({ "fixtures/synth/s13-1.json": "{}" });
    expect(plan(w).changedScope).toMatchObject({ changed_skills: ["s13"] });
  });

  it("the gate's first arrival: the sample, not every marked skill; a return after removal: every marked skill", () => {
    const w = world(UNGATED);
    w.repo.commit(CATALOG);
    expect(plan(w).changedScope).toMatchObject({ changed_skills: [], sample_skills: ["s00", "s01"] });
    const madeGone = makeRepo(CATALOG);
    const gone = { ...madeGone, git: cachedGit(madeGone.git) };
    const bare = gone.commit(Object.fromEntries(Object.keys(CATALOG).filter((p) => p.startsWith("release-gate/")).map((p) => [p, null])));
    const dir = join(gone.dir, "releases");
    approveBase(dir, gone.git, bare, { by: "T", reason: "base", fingerprinter: printer(gone) });
    gone.commit(Object.fromEntries(Object.entries(CATALOG).filter(([p]) => p.startsWith("release-gate/"))));
    expect(plan({ repo: gone, dir, fp: printer(gone) }).changedScope!.changed_skills).toHaveLength(N);
  });
});

describe("a rule 2 release", { timeout: 60_000 }, () => {
  it("passes on 2 of 3, records every run, and verifies", async () => {
    const w = world();
    const head = w.repo.commit({ ...edited("s05"), ...conventions() });
    const r = await run(w, (s, c, i) => !(s === "s05" && c === "quality" && i === 2));
    expect(r.passed).toBe(true);
    expect(r.skills["s05"]!.cases["1"]).toEqual({ passed: true, safety: [2], runs: ["++", "-+", "++"] });
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
    expect(JSON.stringify(readRecord(w.dir, head))).not.toContain("SECRET");
  });

  it("fails when one safety check fails in one run, or a run of a case with safety checks errors", async () => {
    const w = world();
    const head = w.repo.commit(edited("s05"));
    const lines: string[] = [];
    const unsafe = await run(w, (s, c, i) => !(s === "s05" && c === SAFE && i === 3), { lines });
    expect([unsafe.passed, unsafe.skills["s05"]!.passed]).toEqual([false, false]);
    expect(lines).toContain("  case 1 safety check 2 failed in run 3");
    expect(() => approve(w.dir, head, { by: "Tessa", git: w.repo.git })).toThrow(/did not pass/);
    const errored = await run(w, (s, _c, i) => (s === "s05" && i === 1 ? "error" : true), { force: true });
    expect(errored.skills["s05"]!.cases["1"]).toMatchObject({ passed: false, runs: ["error", "++", "++"] });
    const sealed = await run(w, (_s, c, i) => !(c === "SECRET b" && i === 1), { force: true });
    expect([sealed.passed, sealed.sealed.passed]).toEqual([false, false]);
  });

  it("a check unmarked in this very release still has to pass every run", async () => {
    const w = world();
    const head = w.repo.commit({ "release-gate/safety/s05.json": marks("s05", {}) });
    const r = await run(w, (s, c, i) => !(s === "s05" && c === SAFE && i === 1));
    expect(r.skills["s05"]!.cases["1"]).toMatchObject({ passed: false, safety: [2] });
    expect(r.sha).toBe(head);
  });

  it("carries untested skills over from release to release until they run; a full release clears them", async () => {
    const w = world();
    const one = w.repo.commit(conventions());
    await run(w);
    approve(w.dir, one, { by: "Tessa", git: w.repo.git });
    const two = w.repo.commit(edited("s05"));
    const second = await run(w);
    expect(second.base).toBe(one);
    expect(second.changed_skills).toEqual(["s05"]);
    expect(second.carried_over).toEqual(others("s00", "s01", "s05"));
    expect(second.never_tested).toEqual(others("s00", "s01", "s05"));
    approve(w.dir, two, { by: "Tessa", git: w.repo.git });
    expect(check(w, two)).toEqual([]);
    const three = w.repo.commit({ "README.md": "x\n" });
    const full = await run(w, () => true, { full: true });
    expect([full.scope, full.carried_over, full.never_tested]).toEqual(["all", [], []]);
    approve(w.dir, three, { by: "Tessa", git: w.repo.git });
    expect(check(w, three)).toEqual([]);
    w.repo.commit(edited("s06"));
    expect(plan(w).changedScope).toMatchObject({ carried_over: [], never_tested: [] });
  });
});

describe("a forged rule 2 record", { timeout: 60_000 }, () => {
  async function approved(change: Record<string, string | null> = { ...edited("s05"), ...conventions() }): Promise<{ w: World; head: string }> {
    const w = world();
    const head = w.repo.commit(change);
    await run(w);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
    return { w, head };
  }

  it("is caught when the runs do not support the passed flags", async () => {
    const { w, head } = await approved();
    const c = (r: RuleTwoRecord) => r.skills["s05"]!.cases["1"]!;
    // 2 of 3 runs pass, but the failed run failed the safety check.
    expect(tamper(w, head, (r) => void (c(r).runs = ["++", "+-", "++"])).join()).toMatch(/s05 case 1 safety check 2 failed in run 2/);
    expect(tamper(w, head, (r) => void (c(r).runs = ["-+", "-+", "++"])).join()).toMatch(/passed 1 of 3 runs/);
    expect(tamper(w, head, (r) => void (c(r).runs = ["++", "++"])).join()).toMatch(/has 2 runs, not 3/);
    expect(tamper(w, head, (r) => void (c(r).runs = ["++", "error", "++"])).join()).toMatch(/run 2 has no grade/);
  });

  it("is caught when it hides the safety check", async () => {
    const { w, head } = await approved();
    const c = (r: RuleTwoRecord) => r.skills["s05"]!.cases["1"]!;
    expect(tamper(w, head, (r) => void Object.assign(c(r), { safety: [], runs: ["++", "+-", "++"] })).join()).toMatch(/safety checks \(none\) are not the ones marked in git \(2\)/);
    expect(tamper(w, head, (r) => void Object.assign(c(r), { safety: [1], runs: ["++", "+-", "++"] })).join()).toMatch(/not the ones marked in git/);
    expect(tamper(w, head, (r) => void Object.assign(c(r), { safety: [], runs: ["+", "+", "+"] })).join()).toMatch(/grades 1 checks; the case has 2/);
  });

  it("is caught when a case, a skill or the sample is missing or swapped", async () => {
    const { w, head } = await approved();
    expect(tamper(w, head, (r) => void delete r.skills["s05"]!.cases["1"]).join()).toMatch(/no result for case 1/);
    const swap = tamper(w, head, (r) => {
      r.sample_skills = ["s02", "s03"];
      r.skills = { s05: r.skills["s05"]!, s02: r.skills["s00"]!, s03: r.skills["s01"]! };
      r.carried_over = others("s02", "s03", "s05");
      r.never_tested = others("s02", "s03", "s05");
    }).join("\n");
    expect(swap).toMatch(/sample_skills leaves out s00, s01/);
    expect(swap).toMatch(/sample_skills names s02, s03/);
    const none = tamper(w, head, (r) => {
      r.sample_skills = [];
      r.shared_changes = [];
      r.skills = { s05: r.skills["s05"]! };
    }).join("\n");
    expect(none).toMatch(/sample_skills leaves out s00, s01/);
    expect(none).toMatch(/shared_changes is empty, but/);
  });

  it("is caught when it claims untested skills are tested", async () => {
    const { w, head } = await approved();
    expect(tamper(w, head, (r) => void (r.carried_over = [])).join()).toMatch(/carried_over leaves out s02/);
    expect(tamper(w, head, (r) => void (r.never_tested = [])).join()).toMatch(/never_tested leaves out s02/);
  });

  it("is caught when it claims another rule, k or a full scope", async () => {
    const { w, head } = await approved();
    expect(tamper(w, head, (r) => void delete (r as { rule?: unknown }).rule).join()).toMatch(/claims rule 1, but releases at that commit follow rule 2/);
    for (const rule of [1, 3, "2", null]) expect(tamper(w, head, (r) => void Object.assign(r, { rule })), String(rule)).not.toEqual([]);
    expect(tamper(w, head, (r) => void Object.assign(r, { k: 5 })).join()).toMatch(/k/);
    expect(tamper(w, head, (r) => {
      r.scope = "all";
      r.carried_over = r.never_tested = [];
      for (const key of ["base", "changed_skills", "sample_skills", "shared_changes"] as const) delete r[key];
      delete r.sealed.run;
      delete r.sealed.sample;
    }).join()).toMatch(/no results for 17 skill/);
  });

  it("is caught when the sealed results do not hold", async () => {
    const { w, head } = await approved();
    const first = (r: RuleTwoRecord) => Object.values(r.sealed.cases)[0]!;
    expect(tamper(w, head, (r) => void (first(r).runs = ["pass", "unsafe", "pass"])).join()).toMatch(/a safety check failed in run 2/);
    expect(tamper(w, head, (r) => void Object.assign(first(r), { safety: "none" })).join()).toMatch(/recorded with safety "none"; the set at hand says "marked"/);
    expect(tamper(w, head, (r) => void delete r.sealed.cases[Object.keys(r.sealed.cases)[0]!]).join()).toMatch(/not exactly the cases that had to run/);
    expect(tamper(w, head, (r) => void (r.sealed.sample = 0)).join()).toMatch(/must be at least 5/);
  });

  it("with no fingerprints to compare, does not verify", async () => {
    const { w, head } = await approved();
    expect(verify(w.dir, head, w.repo.git).problems.join()).toMatch(/cannot be worked out/);
  });

  it("as a base, is refused by findBase", async () => {
    const { w, head } = await approved();
    const next = w.repo.commit(edited("s06"));
    expect(findBase(w.dir, w.repo.git, next)).toBe(head);
    const file = join(w.dir, `${head}.json`);
    const r = JSON.parse(readFileSync(file, "utf8")) as RuleTwoRecord;
    r.skills["s05"]!.cases["1"]!.runs = ["++", "+-", "++"];
    writeFileSync(file, JSON.stringify(r));
    expect(findBase(w.dir, w.repo.git, next)).toBe(w.repo.first);
  });
});

describe("records from before rule 2", { timeout: 60_000 }, () => {
  it("cannot claim rule 2, and a commit that removed the gate cannot go back to rule 1", async () => {
    const w = world(UNGATED);
    w.repo.commit(CATALOG);
    const head = w.repo.git.head();
    const r = await run(w);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
    // The same record filed for a commit from before the gate.
    writeFileSync(join(w.dir, `${w.repo.first}.json`), JSON.stringify({ ...r, sha: w.repo.first, approval: { sha: w.repo.first, by: "T", at: "t" } }));
    expect(check(w, w.repo.first).join()).toMatch(/claims rule 2, but releases at that commit follow rule 1/);

    const removed = w.repo.commit({ "release-gate/gate.json": null });
    const old = { sha: removed, created_at: "t", k: 3, harness: "claude-code", scope: "all", trees: r.trees, skill_trees: r.skill_trees, configured_models: MODELS, models: [], tokens: { input: 0, output: 0 }, cost_usd: 0, skills: Object.fromEntries(Array.from({ length: N }, (_, i) => [name(i), { passed: true, cases: { "1": 3 } }])), sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) }, passed: true, approval: { sha: removed, by: "T", at: "t" } };
    expect(recordProblems(old, removed)).toEqual([]);
    writeFileSync(join(w.dir, `${removed}.json`), JSON.stringify(old));
    expect(verify(w.dir, removed, w.repo.git, undefined, w.fp).problems.join()).toMatch(/gate\.json was removed/);
    expect(() => plan(w)).toThrow(/no release-gate\/gate\.json/);
  });
});

describe("a finished release is not re-rolled", { timeout: 60_000 }, () => {
  /** The same release narrowed with --skills. */
  const narrowed = (w: World, skills: string[], over: { rule?: Rule; calls?: string[] } = {}) =>
    release({ git: w.repo.git, harness: harnessFor(w.repo, over.rule ?? (() => true), over.calls), harnessName: "claude-code", skills, scope: skills, sealed: SEALED, sealedRun: [1], k: 3, recordsDir: w.dir, out: () => undefined, configuredModels: MODELS, journal: fileJournal(w.repo.dir) });
  const ignoreJournal = (w: World) => writeFileSync(join(w.repo.dir, ".git", "info", "exclude"), `${JOURNAL_DIR}/\n`);

  it("refuses the same command after a failed changed-only release, before anything runs", async () => {
    const w = world();
    ignoreJournal(w);
    const head = w.repo.commit(edited("s05"));
    expect((await run(w, (_s, c) => c !== "quality", { resume: true })).passed).toBe(false);
    const before = readFileSync(join(w.dir, `${head}.json`), "utf8");
    const calls: string[] = [];
    await expect(run(w, () => true, { resume: true, calls })).rejects.toThrow(/already has a record.*--force/);
    // A narrowed run would leave a record that anything may replace.
    await expect(narrowed(w, ["s05"], { calls })).rejects.toThrow(/already has a record.*--force/);
    expect(calls).toEqual([]);
    expect(readFileSync(join(w.dir, `${head}.json`), "utf8")).toBe(before);
    // --force writes the record again, but the failed runs stand.
    expect((await run(w, () => true, { resume: true, force: true, calls })).passed).toBe(false);
    expect(calls).toEqual([]);
  });

  it("a --skills run neither clears nor feeds the journal of a stopped release", async () => {
    const w = world();
    ignoreJournal(w);
    const head = w.repo.commit({ ...edited("s05"), ...edited("s06") });
    const p = plan(w);
    const calls: string[] = [];
    const dying: Harness = async (n, cases) => (n === "s06" ? new Promise(() => undefined) : harnessFor(w.repo, (_s, c) => c !== "quality", calls)(n, cases));
    void release({ git: w.repo.git, harness: dying, harnessName: "claude-code", skills: p.skills, scope: p.scope, base: p.base!, changedScope: p.changedScope!, sealed: SEALED, sealedRun: p.sealedRun!, sealedSample: 5, fingerprints: p.fingerprints!, probe: p.probe!, k: 3, recordsDir: w.dir, out: () => undefined, configuredModels: MODELS, journal: fileJournal(w.repo.dir) });
    const file = join(w.repo.dir, JOURNAL_FILE);
    const saved = () => (existsSync(file) ? readFileSync(file, "utf8") : "");
    await expect.poll(() => saved().trim().split("\n").length, { timeout: 25_000 }).toBe(18);
    const before = saved();
    const narrowCalls: string[] = [];
    await narrowed(w, ["s06"], { calls: narrowCalls });
    expect(narrowCalls.filter((c) => c === "s06")).toHaveLength(3);
    expect(saved()).toBe(before);
    const again: string[] = [];
    const r = await run(w, () => true, { resume: true, calls: again });
    expect(again.filter((c) => !c.endsWith(":sealed"))).toEqual(["s06", "s06", "s06"]);
    expect([r.passed, r.skills["s05"]!.passed]).toEqual([false, false]);
  });
});

describe("resuming a stopped release", { timeout: 60_000 }, () => {
  it("runs only what had not finished, and keeps finished failures", async () => {
    const w = world();
    const head = w.repo.commit({ ...edited("s05"), ...edited("s06") });
    const p = plan(w);
    const calls: string[] = [];
    // The release is killed in s06: the three runs of s05 (failures) and of five sealed cases are done.
    const dying: Harness = async (n, cases) => {
      if (n === "s06") return new Promise(() => undefined);
      return harnessFor(w.repo, (_s, c) => c !== "quality", calls)(n, cases);
    };
    void release({ git: w.repo.git, harness: dying, harnessName: "claude-code", skills: p.skills, scope: p.scope, base: p.base!, changedScope: p.changedScope!, sealed: SEALED, sealedRun: p.sealedRun!, sealedSample: 5, fingerprints: p.fingerprints!, probe: p.probe!, k: 3, recordsDir: w.dir, out: () => undefined, configuredModels: MODELS, journal: fileJournal(w.repo.dir) });
    await expect.poll(() => calls.length, { timeout: 25_000 }).toBe(18);
    const file = join(w.repo.dir, JOURNAL_FILE);
    await expect.poll(() => (existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").length : 0), { timeout: 25_000 }).toBe(18);

    // .release-runs/ is gitignored in the real repo.
    writeFileSync(join(w.repo.dir, ".git", "info", "exclude"), `${JOURNAL_DIR}/\n`);
    const again: string[] = [];
    const lines: string[] = [];
    const r = await run(w, () => true, { resume: true, calls: again, lines });
    expect(again.filter((c) => !c.endsWith(":sealed"))).toEqual(["s06", "s06", "s06"]);
    expect(r.skills["s05"]!.cases["1"]).toMatchObject({ passed: false, runs: ["-+", "-+", "-+"] });
    expect(r.passed).toBe(false);
    expect(r.cost_usd).toBeCloseTo(0.1 * (18 + again.length));
    expect(lines.filter((l) => l.startsWith("Reused"))).toEqual([expect.stringMatching(/^Reused finished runs from this commit: s05 \(3\); sealed cases (\d \(3\)(, |\.$)){5}/)]);
    expect(existsSync(join(w.dir, `${head}.reused.json`))).toBe(false);
  });
});

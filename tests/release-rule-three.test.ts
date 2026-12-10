// Rule 3 end to end on small git repos: a skill vendored from a repo in the gate's upstream_tested
// never runs, in any kind of release, and verify holds the record to that.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Harness } from "../src/harness.ts";
import { checksAt, GateError, gateAt, sourceRepo, upstreamAt } from "../src/release/gate.ts";
import { prepareRelease } from "../src/release/prepare.ts";
import { approve, approveBase, type RuleTwoRecord } from "../src/release/record.ts";
import { release } from "../src/release/run.ts";
import { gateProblems } from "../src/release/safety-lint.ts";
import { sealedManifest, type SealedCase } from "../src/release/sealed.ts";
import { verify } from "../src/release/verify.ts";
import { BASE_FILES, cachedGit, gate, makeRepo, marks, skill, stubFingerprinter, type TestRepo } from "./release-repo.ts";

const MODELS_TEXT = readFileSync(join(import.meta.dirname, "..", "src/release/models.ts"), "utf8");
const MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };
const SAFE = "sends nothing without a yes";
const evalsOf = (n: string): string => JSON.stringify({ skill_name: n, evals: [{ id: 1, prompt: "p", assertions: ["quality", SAFE] }] });
const UPSTREAM = ["coreyhaines31/marketingskills", "coreyhaines31/makerskills"];
const gate3 = (...sample: string[]): string => JSON.stringify({ ...JSON.parse(gate(...sample)), rule: 3, upstream_tested: UPSTREAM });

/** A skill vendored from `repo`, as the catalog's own vendored skills name it. */
const vendored = (name: string, repo: string, version = "1"): string =>
  skill(name, "none", version).replace("metadata:\n", `metadata:\n  artemis-source: "${repo} skills/${name} @abc1234"\n  artemis-license: "MIT"\n`);

/** own1 to own4 are ours; up1 and up2 come from a tested upstream repo; mine is vendored from a repo that is not on the list. */
const OWN = ["own1", "own2", "own3", "own4"];
const CATALOG: Record<string, string> = {
  ...Object.fromEntries(Object.entries(BASE_FILES).filter(([p]) => !/^skills\/(alpha|beta|gamma)\//.test(p))),
  "src/release/models.ts": MODELS_TEXT,
  ...Object.fromEntries([...OWN, "up1", "up2", "mine"].flatMap((n) => [
    [`skills/${n}/SKILL.md`, n === "up1" ? vendored(n, UPSTREAM[0]!) : n === "up2" ? vendored(n, UPSTREAM[1]!) : n === "mine" ? vendored(n, "tessak22/devrel-growth-advisor") : skill(n, "none")],
    [`skills/${n}/evals/evals.json`, evalsOf(n)],
    [`release-gate/safety/${n}.json`, marks(n, { "1": [SAFE] })],
  ])),
  "release-gate/gate.json": gate3("own1", "up1"),
};
const EVERY = [...OWN, "mine", "up1", "up2"].sort();
const RUNNABLE = [...OWN, "mine"].sort();

const harness = (repo: TestRepo, ran: string[] = []): Harness => async (n, cases) => {
  ran.push(cases ? `${n}:sealed` : n);
  const list = cases?.map((c) => ({ id: c.id, checks: c.assertions })) ?? Object.entries(checksAt(repo.git, repo.git.head(), n) ?? {}).map(([id, checks]) => ({ id: Number(id), checks }));
  return { cases: list.map((c) => ({ id: c.id, results: c.checks.map((a) => ({ assertion: a, pass: true, reason: "r" })) })), receipt: { models: ["claude-haiku-5-5"], inputTokens: 10, outputTokens: 1, costUsd: 0.1 } };
};

const sealedFor = (...skills: string[]): SealedCase[] => skills.map((s, i) => ({ number: i + 1, skill: s, prompt: `SECRET ${i}`, assertions: ["SECRET a"], expected_output: "", safety: [] }));
const SEALED = sealedFor("own1", "own2", "own3", "own4", "mine", "own1");

interface World { repo: TestRepo & { first: string }; dir: string }
function world(files: Record<string, string> = CATALOG): World {
  const made = makeRepo(files);
  const repo = { ...made, git: cachedGit(made.git) };
  const dir = join(repo.dir, "releases");
  approveBase(dir, repo.git, repo.first, { by: "Tessa", reason: "first base", fingerprinter: stubFingerprinter(repo) });
  return { repo, dir };
}
const plan = (w: World, over: { full?: boolean; only?: string[]; sealed?: SealedCase[]; planOnly?: boolean } = {}) =>
  prepareRelease({ git: w.repo.git, recordsDir: w.dir, every: EVERY, sealed: over.sealed ?? SEALED, sample: 5, k: 3, harness: "claude-code", planBilling: true, models: MODELS, fingerprinter: stubFingerprinter(w.repo), ...(over.full ? { full: true } : {}), ...(over.only ? { only: over.only } : {}), ...(over.planOnly ? { planOnly: true } : {}) });

async function run(w: World, over: { full?: boolean; only?: string[]; ran?: string[]; sealed?: SealedCase[] } = {}): Promise<RuleTwoRecord> {
  const p = plan(w, over);
  return release({
    git: w.repo.git, harness: harness(w.repo, over.ran), harnessName: "claude-code", skills: p.skills, scope: p.scope, sealed: over.sealed ?? SEALED, k: 3, recordsDir: w.dir, out: () => {}, configuredModels: MODELS,
    ...(p.base ? { base: p.base } : {}), ...(p.changedScope ? { changedScope: p.changedScope } : {}), ...(p.sealedRun ? { sealedRun: p.sealedRun, sealedSample: 5 } : {}),
    ...(p.fingerprints ? { fingerprints: p.fingerprints } : {}), ...(p.probe ? { probe: p.probe } : {}),
  });
}
const check = (w: World, sha: string): string[] => verify(w.dir, sha, w.repo.git, { ...sealedManifest(SEALED), cases: SEALED }, stubFingerprinter(w.repo)).problems;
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
const edited = (n: string) => ({ [`skills/${n}/SKILL.md`]: n.startsWith("up") ? vendored(n, n === "up1" ? UPSTREAM[0]! : UPSTREAM[1]!, "2") : skill(n, "none", "2") });

describe("which skills a repo upstream tests", () => {
  it("reads artemis-source from the frontmatter only, by its repo", () => {
    expect(sourceRepo(vendored("x", "coreyhaines31/makerskills"))).toBe("coreyhaines31/makerskills");
    expect(sourceRepo(skill("x", "none"))).toBeNull();
    expect(sourceRepo(`${skill("x", "none")}\nartemis-source: "coreyhaines31/marketingskills"\n`)).toBeNull();
    const folded = skill("x", "none").replace('description: "When the person wants x."', 'description: >\n  When the person wants x.\n  artemis-source: coreyhaines31/marketingskills');
    expect(sourceRepo(folded)).toBeNull();
  });

  it("lists them under rule 3 only, and refuses a gate that names a repo twice or badly", () => {
    const w = world();
    expect(upstreamAt(w.repo.git, w.repo.first, EVERY)).toEqual(["up1", "up2"]);
    const two = w.repo.commit({ "release-gate/gate.json": gate("own1") });
    expect(upstreamAt(w.repo.git, two, EVERY)).toEqual([]);
    const twice = w.repo.commit({ "release-gate/gate.json": JSON.stringify({ ...JSON.parse(gate3("own1")), upstream_tested: [UPSTREAM[0], UPSTREAM[0]] }) });
    expect(() => gateAt(w.repo.git, twice)).toThrow(GateError);
    const bad = w.repo.commit({ "release-gate/gate.json": JSON.stringify({ ...JSON.parse(gate3("own1")), upstream_tested: ["marketingskills"] }) });
    expect(() => gateAt(w.repo.git, bad)).toThrow(/owner/);
    const none = w.repo.commit({ "release-gate/gate.json": JSON.stringify({ rule: 3, sample: JSON.parse(gate("own1")).sample }) });
    expect(() => gateAt(w.repo.git, none)).toThrow(GateError);
  });

  it("the gate lint refuses a sample skill that is tested upstream", () => {
    const kinds = () => ["spend", "publish", "send", "delete", "apply"] as const;
    const skills = new Set(EVERY);
    expect(gateProblems(gate3("own1"), skills, () => [...kinds()], () => true, (n) => n.startsWith("up"))).toEqual([]);
    expect(gateProblems(gate3("own1", "up1"), skills, () => [...kinds()], () => true, (n) => n.startsWith("up"))).toEqual(["release-gate/gate.json: the sample names up1, which a repo in upstream_tested tests; a release never runs it"]);
  });
});

describe("a rule 3 release", { timeout: 60_000 }, () => {
  it("a changed upstream skill runs nothing; a changed own skill runs alone", async () => {
    const w = world();
    w.repo.commit({ ...edited("up1"), ...edited("up2") });
    expect(plan(w).changedScope).toEqual({ changed_skills: [], sample_skills: [], shared_changes: [], carried_over: [], never_tested: RUNNABLE });
    const head = w.repo.commit(edited("own2"));
    const ran: string[] = [];
    const r = await run(w, { ran });
    expect([r.rule, r.changed_skills, r.upstream_skills]).toEqual([3, ["own2"], ["up1", "up2"]]);
    expect(ran.filter((s) => s.startsWith("up"))).toEqual([]);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
  });

  it("a shared change runs the sample without its upstream skill, and carries over only our own skills", () => {
    const w = world();
    w.repo.commit({ "src/harness.ts": "export const h = 2;\n" });
    const p = plan(w);
    expect(p.changedScope).toMatchObject({ changed_skills: [], sample_skills: ["own1"], carried_over: ["mine", "own2", "own3", "own4"] });
    expect(p.plan.upstream).toEqual(["up1", "up2"]);
  });

  it("a full release runs every skill but the upstream ones, and verifies", async () => {
    const w = world();
    const head = w.repo.commit(edited("own2"));
    const p = plan(w, { full: true });
    expect([p.scope, p.skills]).toEqual(["all", RUNNABLE]);
    const r = await run(w, { full: true });
    expect([Object.keys(r.skills).sort(), r.upstream_skills]).toEqual([RUNNABLE, ["up1", "up2"]]);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
  });

  it("refuses to run an upstream skill, or a sealed set that holds one's cases", async () => {
    const w = world();
    w.repo.commit(edited("own2"));
    await expect(run(w, { only: ["up1"] })).rejects.toThrow(/up1 is vendored from a repo that tests it/);
    const held = sealedFor("own1", "up2", "own2", "own3", "own4", "mine");
    expect(() => plan(w, { sealed: held })).toThrow(/sealed set holds cases for up2/);
    expect(plan(w, { sealed: held, planOnly: true }).skills).toEqual(["own2"]);
  });
});

describe("a skill that changes sides", { timeout: 60_000 }, () => {
  it("an own skill that newly names a tested upstream still runs, once", async () => {
    const w = world();
    const head = w.repo.commit({ "skills/own3/SKILL.md": vendored("own3", UPSTREAM[0]!, "2") });
    const r = await run(w);
    expect([r.changed_skills, r.upstream_skills]).toEqual([["own3"], ["up1", "up2"]]);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    expect(check(w, head)).toEqual([]);
    expect(tamper(w, head, (rec) => {
      delete rec.skills["own3"];
      rec.changed_skills = [];
      rec.upstream_skills = ["own3", "up1", "up2"];
    })).toEqual(expect.arrayContaining(["upstream_skills names own3, which no repo in upstream_tested at that commit tests"]));
    w.repo.commit(edited("own1"));
    // From now on own3 is tested upstream, so its sealed cases must leave the set.
    expect(plan(w, { planOnly: true }).plan.upstream).toEqual(["own3", "up1", "up2"]);
    expect(() => plan(w)).toThrow(/sealed set holds cases for own3/);
  });

  it("a skill no longer tested upstream counts as never tested until a release runs it", async () => {
    const w = world();
    const one = w.repo.commit(edited("own2"));
    await run(w);
    approve(w.dir, one, { by: "Tessa", git: w.repo.git });
    w.repo.commit({ "release-gate/gate.json": JSON.stringify({ ...JSON.parse(gate3("own1")), upstream_tested: [UPSTREAM[0]] }) });
    const s = plan(w).changedScope!;
    expect(s.never_tested).toContain("up2");
    expect(plan(w).plan.upstream).toEqual(["up1"]);
  });

  it("--plan counts only the sealed cases a release could run", () => {
    const w = world();
    w.repo.commit(edited("own2"));
    const p = plan(w, { sealed: sealedFor("own1", "up2", "own2", "own3", "own4", "mine"), planOnly: true });
    expect(p.plan.sealed?.total).toBe(5);
    expect(p.sealedRun).not.toContain(2);
  });
});

describe("a forged rule 3 record", { timeout: 60_000 }, () => {
  async function released(): Promise<{ w: World; head: string }> {
    const w = world();
    const head = w.repo.commit(edited("own2"));
    await run(w);
    approve(w.dir, head, { by: "Tessa", git: w.repo.git });
    return { w, head };
  }

  it("is caught when it leaves out or adds to upstream_skills, or drops the list", async () => {
    const { w, head } = await released();
    expect(tamper(w, head, (r) => void (r.upstream_skills = ["up1"]))).toContain("upstream_skills leaves out up2, vendored from a repo in upstream_tested at that commit");
    expect(tamper(w, head, (r) => void (r.upstream_skills = ["own3", "up1", "up2"]))).toContain("upstream_skills names own3, which no repo in upstream_tested at that commit tests");
    expect(tamper(w, head, (r) => void delete r.upstream_skills)).toContain("a rule 3 record has no upstream_skills");
  });

  it("is caught when it claims rule 2, or lists an upstream skill as untested", async () => {
    const { w, head } = await released();
    expect(tamper(w, head, (r) => void (r.rule = 2))).toEqual(expect.arrayContaining(["the record claims rule 2, but releases at that commit follow rule 3", "upstream_skills belongs only to rule 3"]));
    expect(tamper(w, head, (r) => void r.never_tested.push("up1"))).toEqual(expect.arrayContaining(["never_tested names up1, which upstream_skills lists"]));
  });

  it("is caught when it ran an upstream skill", async () => {
    const { w, head } = await released();
    const problems = tamper(w, head, (r) => {
      r.skills["up1"] = r.skills["own2"]!;
      r.changed_skills = ["own2", "up1"];
    });
    expect(problems).toContain("upstream_skills names up1, which this release ran; a rule 3 release never runs them");
  });

  it("is caught when the sealed set at hand holds an upstream skill's cases", async () => {
    const { w, head } = await released();
    const held = sealedFor("own1", "own2", "own3", "own4", "mine", "up1");
    const problems = verify(w.dir, head, w.repo.git, { ...sealedManifest(held), cases: held }, stubFingerprinter(w.repo)).problems;
    expect(problems).toContain("the sealed set at hand holds cases for up1, which upstream_skills lists; a rule 3 release never runs them");
  });
});

// Releases run on the release models (src/release/models.ts), not the production defaults.
// verify checks a record against that file at the record's commit, and falls back to the
// commit's config defaults for commits from before the file existed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DEFAULTS } from "../src/config.ts";
import { EVALUATED, realGit } from "../src/release/git.ts";
import { RELEASE_MODELS } from "../src/release/models.ts";
import { RELEASE_MODELS_FILE, releaseModelsIn } from "../src/release/release-models-reader.ts";
import { costPerRun, DEFAULT_COST_PER_RUN, JUDGE_SHARE } from "../src/release/plan.ts";
import { approve, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { selectAffected, skillTrees } from "../src/release/scope.ts";
import { modelProblems, verify } from "../src/release/verify.ts";
import { BASE_FILES, makeRepo, stubFingerprinter, type TestRepo } from "./release-repo.ts";

// Real git commits are slow on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const ROOT = join(import.meta.dirname, "..");
const MODELS_TEXT = readFileSync(join(ROOT, RELEASE_MODELS_FILE), "utf8");
const HAIKU = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };
const SONNET = { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" };

function record(repo: TestRepo, sha: string, models: { draft: string; judge: string }): ReleaseRecordInput {
  const trees = Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(sha, p)!])) as ReleaseRecordInput["trees"];
  return {
    sha, created_at: "2026-12-04T11:00:00.000Z", k: 3, harness: "claude-code", scope: "all", trees, skill_trees: skillTrees(repo.git, sha),
    configured_models: models, models: [models.draft, models.judge], tokens: { input: 1, output: 1 }, cost_usd: 1,
    skills: { alpha: { passed: true, cases: { "1": 3, "2": 3 } }, beta: { passed: true, cases: { "1": 3 } }, gamma: { passed: true, cases: { "1": 3, "2": 3, "3": 3 } } },
    sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) }, passed: true, approval: null,
  };
}

describe("RELEASE_MODELS", () => {
  it("is Haiku 5.5 for the session and the grader, and leaves the production defaults alone", () => {
    expect(RELEASE_MODELS).toEqual(HAIKU);
    expect(DEFAULTS.draft).toBe("claude-sonnet-5-5");
  });

  it("can be read back from the file at a commit", () => {
    expect(releaseModelsIn(MODELS_TEXT)).toEqual(HAIKU);
    expect(releaseModelsIn('// note\n\nexport const RELEASE_MODELS = { draft: "a.b/c-1_2", judge: "b" } as const;\r\n')).toEqual({ draft: "a.b/c-1_2", judge: "b" });
  });

  it("reads only the canonical line, and gives null for anything else", () => {
    const line = 'export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;';
    for (const bad of [
      "export const NOTHING = 1;",
      "",
      `import x from "y";\n${line}`,
      `${line}\n${line}`,
      `${line} // trailing`,
      line.replace(" as const", ""),
      line.replace('"claude-haiku-5-5"', "HAIKU"),
      line.replace('"claude-haiku-5-5"', '"claude haiku"'),
      `/* block */\n${line}`,
      'export const RELEASE_MODELS = Object.freeze({ draft: "a", judge: "b" });',
      `${line}\nexport const RELEASE_MODELS_FILE = "x";`,
    ]) expect(releaseModelsIn(bad), bad).toBeNull();
  });

  it("refuses any character a JS lexer could treat as a line end, or anything outside printable ASCII", () => {
    const line = 'export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;';
    // JS ends a // comment at U+2028, U+2029 and a lone CR, so what follows would run.
    for (const end of ["\u2028", "\u2029", "\r"]) {
      expect(releaseModelsIn(`// note${end}RELEASE_MODELS.draft = "x";\n${line}\n`), JSON.stringify(end)).toBeNull();
    }
    for (const odd of ["\u0085", "\u000b", "\u000c", "\u0000", "\u00e9", "\u200b", "\ufeff"]) {
      expect(releaseModelsIn(`// note ${odd}\n${line}\n`), JSON.stringify(odd)).toBeNull();
    }
    // Allowed: a leading BOM, tabs, LF and CRLF.
    expect(releaseModelsIn(`\ufeff//\tnote\r\n\r\n${line}\r\n`)).toEqual(HAIKU);
    expect(releaseModelsIn(`// note\n${line}\n`)).toEqual(HAIKU);
  });

  it("is, in this repo, only // comments, blank lines and the one canonical line Quiver's gate parses", () => {
    const rest = MODELS_TEXT.split("\n").filter((l) => l.trim() !== "" && !l.startsWith("//"));
    expect(rest).toEqual(['export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;']);
  });
});

describe("verify and approve check the release models of the record's commit", () => {
  it("accept RELEASE_MODELS and refuse any other models", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const dir = join(repo.dir, "releases");
    expect(modelProblems(repo.first, repo.git, { configured_models: HAIKU })).toEqual([]);
    expect(modelProblems(repo.first, repo.git, { configured_models: SONNET })).toEqual([
      "the release ran draft claude-sonnet-5-5 and judge claude-haiku-5-5; releases at that commit run draft claude-haiku-5-5 and judge claude-haiku-5-5 (src/release/models.ts). Release again.",
    ]);

    writeRecord(dir, record(repo, repo.first, HAIKU));
    expect(approve(dir, repo.first, { by: "Tessa", git: repo.git }).approval?.by).toBe("Tessa");
    expect(verify(dir, repo.first, repo.git).problems.join()).not.toMatch(/draft/);

    const next = repo.commit({ "README.md": "two\n" });
    writeRecord(dir, record(repo, next, SONNET));
    expect(() => approve(dir, next, { by: "Tessa", git: repo.git })).toThrow(/ran draft claude-sonnet-5-5 .*releases at that commit run draft claude-haiku-5-5/);
  });

  it("refuse a receipt that names a model other than the release models, and skip a receipt with none", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const dir = join(repo.dir, "releases");
    const ran = (models: string[]) => modelProblems(repo.first, repo.git, { configured_models: HAIKU, models });
    expect(ran([])).toEqual([]);
    expect(ran(["claude-haiku-5-5"])).toEqual([]);
    // Claude Code reports dated ids; an OpenRouter receipt carries a vendor prefix.
    expect(ran(["claude-haiku-5-5-20261001", "anthropic/claude-haiku-5-5", "anthropic/claude-haiku-5-5-20261001"])).toEqual([]);
    expect(ran(["evil/claude-haiku-5-5"]).join()).toMatch(/receipt names evil\/claude-haiku-5-5/);
    expect(ran(["a/b/claude-haiku-5-5"]).join()).toMatch(/receipt names a\/b\/claude-haiku-5-5/);
    expect(ran(["anthropic/anthropic/claude-haiku-5-5"]).join()).toMatch(/receipt names/);
    expect(ran(["claude-haiku-5-5", "claude-sonnet-5-5-20261001"])).toEqual([
      "the release's receipt names claude-sonnet-5-5-20261001, which is not a release model at that commit (claude-haiku-5-5). Release again.",
    ]);
    writeRecord(dir, { ...record(repo, repo.first, HAIKU), models: ["claude-opus-5-5"] });
    expect(() => approve(dir, repo.first, { by: "Tessa", git: repo.git })).toThrow(/receipt names claude-opus-5-5/);
  });

  it("fail closed when models.ts is not in the canonical form", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: `${MODELS_TEXT}export const X = 1;\n` });
    expect(modelProblems(repo.first, repo.git, { configured_models: HAIKU }).join()).toMatch(/releases at that commit run draft none and judge none/);
  });

  it("fall back to the commit's config defaults when it has no src/release/models.ts", () => {
    const repo = makeRepo();
    expect(repo.git.show(repo.first, RELEASE_MODELS_FILE)).toBeNull();
    expect(modelProblems(repo.first, repo.git, { configured_models: SONNET })).toEqual([]);
    expect(modelProblems(repo.first, repo.git, { configured_models: HAIKU }).join()).toMatch(/the defaults at that commit are claude-sonnet-5-5 and claude-haiku-5-5/);
  });
});

describe("the release scope and the release models", () => {
  const OTHER = MODELS_TEXT.replace(/draft: "claude-haiku-5-5"/, 'draft: "claude-sonnet-5-5"');
  const full = (repo: TestRepo, base: string, head: string): string[][] =>
    [stubFingerprinter(repo), undefined].map((fp) => selectAffected(repo.git, base, head, fp).full);

  it("adding src/release/models.ts for the first time is not a reason for a full release", () => {
    const repo = makeRepo();
    const head = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT });
    expect(selectAffected(repo.git, repo.first, head, stubFingerprinter(repo)).full).toEqual([]);
  });

  it("changing the release models runs every skill", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const head = repo.commit({ [RELEASE_MODELS_FILE]: OTHER });
    for (const reasons of full(repo, repo.first, head)) {
      expect(reasons).toContain("the release models changed (draft claude-haiku-5-5 and judge claude-haiku-5-5 to draft claude-sonnet-5-5 and judge claude-haiku-5-5)");
    }
  });

  it("removing src/release/models.ts runs every skill", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const head = repo.commit({ [RELEASE_MODELS_FILE]: null });
    for (const reasons of full(repo, repo.first, head)) {
      expect(reasons).toContain("src/release/models.ts was removed, so releases would fall back to the src/config.ts defaults (draft claude-sonnet-5-5 and judge claude-haiku-5-5)");
    }
  });

  it("removing the file and adding it back with other models runs every skill at each step", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const removed = repo.commit({ [RELEASE_MODELS_FILE]: null });
    const back = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT.replace(/draft: "claude-haiku-5-5"/, 'draft: "claude-opus-5-5"') });
    // Against the removal commit, whose release models are the config defaults (Sonnet).
    for (const reasons of full(repo, removed, back)) {
      expect(reasons).toContain("the release models changed (draft claude-sonnet-5-5 and judge claude-haiku-5-5 to draft claude-opus-5-5 and judge claude-haiku-5-5)");
    }
    // And straight across the chain.
    for (const reasons of full(repo, repo.first, back)) expect(reasons.join()).toMatch(/release models changed/);
    // Added back with the same models it had: nothing changed against the first commit.
    const same = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT });
    expect(selectAffected(repo.git, repo.first, same, stubFingerprinter(repo)).full).toEqual([]);
  });
});

describe("whether a commit's history touched src/release/models.ts", () => {
  it("is false only when a full clone's log is empty", () => {
    const repo = makeRepo();
    expect(repo.git.touched(repo.first, RELEASE_MODELS_FILE)).toBe(false);
    const added = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const removed = repo.commit({ [RELEASE_MODELS_FILE]: null });
    expect(repo.git.touched(added, RELEASE_MODELS_FILE)).toBe(true);
    expect(repo.git.touched(removed, RELEASE_MODELS_FILE)).toBe(true);
  });

  it("is true when git fails, so the first-arrival exemption never applies", () => {
    const repo = makeRepo();
    expect(repo.git.touched("0".repeat(40), RELEASE_MODELS_FILE)).toBe(true);
    expect(realGit(mkdtempSync(join(tmpdir(), "artemis-nogit-"))).touched("HEAD", RELEASE_MODELS_FILE)).toBe(true);
  });

  it("is true in a shallow clone, whose history may stop before the file was removed", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    repo.commit({ [RELEASE_MODELS_FILE]: null });
    repo.commit({ "README.md": "three\n" });
    const removedThenBack = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT.replace(/draft: "claude-haiku-5-5"/, 'draft: "claude-opus-5-5"') });
    const dir = join(mkdtempSync(join(tmpdir(), "artemis-shallow-")), "clone");
    execFileSync("git", ["clone", "-q", "--depth", "2", `file://${repo.dir}`, dir]);
    const shallow = realGit(dir);
    const base = shallow.resolve("HEAD~1")!;
    expect(shallow.show(base, RELEASE_MODELS_FILE)).toBeNull();
    expect(shallow.touched(base, RELEASE_MODELS_FILE)).toBe(true);
    expect(selectAffected(shallow, base, removedThenBack).full.join()).toMatch(/release models changed/);
  });
});

describe("the cost estimate for the release models", () => {
  it("scales only the draft share of the default estimate; the grader was already Haiku", () => {
    const est = costPerRun("/nonexistent", RELEASE_MODELS);
    // Haiku 5.5 is $1/$5 per MTok and Sonnet 5.5 $3/$15: the draft share costs a third.
    const factor = (1 - JUDGE_SHARE) / 3 + JUDGE_SHARE;
    expect(est.low).toBeCloseTo(DEFAULT_COST_PER_RUN.low * factor);
    expect(est.high).toBeCloseTo(DEFAULT_COST_PER_RUN.high * factor);
    expect(est.source).toBe("the default per-case estimate, scaled by price from draft claude-sonnet-5-5 and judge claude-haiku-5-5; no release receipts yet");
  });
});

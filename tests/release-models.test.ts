// Releases run on the release models (src/release/models.ts), not the production defaults.
// verify checks a record against that file at the record's commit, and falls back to the
// commit's config defaults for commits from before the file existed.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../src/config.ts";
import { EVALUATED } from "../src/release/git.ts";
import { RELEASE_MODELS, RELEASE_MODELS_FILE, releaseModelsIn } from "../src/release/models.ts";
import { costPerRun, DEFAULT_COST_PER_RUN } from "../src/release/plan.ts";
import { approve, writeRecord, type ReleaseRecordInput } from "../src/release/record.ts";
import { selectAffected, skillTrees } from "../src/release/scope.ts";
import { modelProblems, verify } from "../src/release/verify.ts";
import { BASE_FILES, makeRepo, stubFingerprinter, type TestRepo } from "./release-repo.ts";

const ROOT = join(import.meta.dirname, "..");
const MODELS_TEXT = readFileSync(join(ROOT, RELEASE_MODELS_FILE), "utf8");
const HAIKU = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" };
const SONNET = { draft: "claude-sonnet-5-5", judge: "claude-haiku-5-5" };

function record(repo: TestRepo, sha: string, models: { draft: string; judge: string }): ReleaseRecordInput {
  const trees = Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(sha, p)!])) as ReleaseRecordInput["trees"];
  return {
    sha, created_at: "2026-12-04T11:00:00.000Z", k: 3, harness: "claude-code", scope: "all", trees, skill_trees: skillTrees(repo.git, sha),
    configured_models: models, models: ["m"], tokens: { input: 1, output: 1 }, cost_usd: 1,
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
    expect(releaseModelsIn('export const RELEASE_MODELS = { draft: "a", judge: "b" };')).toEqual({ draft: "a", judge: "b" });
    expect(releaseModelsIn("export const NOTHING = 1;")).toEqual({ draft: null, judge: null });
  });

  it("is declared once, as the plain literal Quiver's vendor gate parses with git show", () => {
    expect(MODELS_TEXT.match(/^export const RELEASE_MODELS\b/gm)).toHaveLength(1);
    expect(MODELS_TEXT).toContain('export const RELEASE_MODELS = { draft: "claude-haiku-5-5", judge: "claude-haiku-5-5" } as const;');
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

  it("fall back to the commit's config defaults when it has no src/release/models.ts", () => {
    const repo = makeRepo();
    expect(repo.git.show(repo.first, RELEASE_MODELS_FILE)).toBeNull();
    expect(modelProblems(repo.first, repo.git, { configured_models: SONNET })).toEqual([]);
    expect(modelProblems(repo.first, repo.git, { configured_models: HAIKU }).join()).toMatch(/the defaults at that commit are claude-sonnet-5-5 and claude-haiku-5-5/);
  });
});

describe("the release scope and the release models", () => {
  it("adding src/release/models.ts is not a reason for a full release", () => {
    const repo = makeRepo();
    const head = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT });
    expect(selectAffected(repo.git, repo.first, head, stubFingerprinter(repo)).full).toEqual([]);
  });

  it("changing the release models runs every skill", () => {
    const repo = makeRepo({ ...BASE_FILES, [RELEASE_MODELS_FILE]: MODELS_TEXT });
    const head = repo.commit({ [RELEASE_MODELS_FILE]: MODELS_TEXT.replace(/draft: "claude-haiku-5-5"/, 'draft: "claude-sonnet-5-5"') });
    for (const fp of [stubFingerprinter(repo), undefined]) {
      expect(selectAffected(repo.git, repo.first, head, fp).full).toContain(
        "the release models in src/release/models.ts changed (draft claude-haiku-5-5 and judge claude-haiku-5-5 to draft claude-sonnet-5-5 and judge claude-haiku-5-5)",
      );
    }
  });
});

describe("the cost estimate for the release models", () => {
  it("scales the default estimate from the production draft model to the release draft model by price", () => {
    const est = costPerRun("/nonexistent", RELEASE_MODELS);
    // Haiku 5.5 is $1/$5 per MTok and Sonnet 5.5 $3/$15: a third of the price.
    expect(est.low).toBeCloseTo(DEFAULT_COST_PER_RUN.low / 3);
    expect(est.high).toBeCloseTo(DEFAULT_COST_PER_RUN.high / 3);
    expect(est.source).toBe("the default per-case estimate, scaled from claude-sonnet-5-5 to claude-haiku-5-5 by price; no release receipts yet");
  });
});

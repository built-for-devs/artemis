// Eval fingerprints against real code: each test repo holds a copy of this repo's src/ and the
// fixture workspace, and the probe runs in temporary worktrees. The recording adapter answers
// every request, so no model is called and nothing leaves the machine.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, symlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { EVALUATED } from "../src/release/git.ts";
import { worktreeFingerprinter } from "../src/release/fingerprint.ts";
import { approveBase, writeRecord } from "../src/release/record.ts";
import { selectAffected, skillTrees } from "../src/release/scope.ts";
import { verify } from "../src/release/verify.ts";
import { main } from "../src/program.ts";
import { ROOT } from "./helpers.ts";
import { BASE_FILES, makeRepo, skill } from "./release-repo.ts";

function filesUnder(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const abs = join(d, name);
      if (statSync(abs).isDirectory()) walk(abs);
      else out[relative(ROOT, abs)] = readFileSync(abs, "utf8");
    }
  };
  walk(dir);
  return out;
}

/** The test catalog's skills and adapters, with this repo's real src/ and fixture workspace. */
function realRepo(over: Record<string, string | null> = {}) {
  const catalog = Object.fromEntries(Object.entries(BASE_FILES).filter(([p]) => p.startsWith("skills/") || p.startsWith("adapters/")));
  const files: Record<string, string> = {
    ...catalog,
    ...filesUnder(join(ROOT, "src")),
    ...filesUnder(join(ROOT, "fixtures", "workspace")),
    "package.json": '{ "type": "module" }\n',
    ".gitignore": "node_modules\n",
  };
  for (const [p, v] of Object.entries(over)) {
    if (v === null) delete files[p];
    else files[p] = v;
  }
  const repo = makeRepo(files);
  symlinkSync(join(ROOT, "node_modules"), join(repo.dir, "node_modules"), "dir");
  return { ...repo, fp: worktreeFingerprinter(repo.dir) };
}

const read = (p: string): string => readFileSync(join(ROOT, p), "utf8");
const INDEX = "src/eval/index.ts";
const LOOP = "src/runner/loop.ts";
const LIBRARY = "src/eval/fake-quiver-library.ts";
const WORK = "src/eval/fake-quiver-work.ts";
/** The eval's scopes argument: `EVAL_SCOPES` on main, `evalScopes(skill)` once skills can opt in. */
const SCOPES_ARG = /scopes: (EVAL_SCOPES|evalScopes\(skill\))/;
/** The eval source with an extra tool scope for one skill only. */
const optInFor = (name: string, scope = "quiver.campaigns"): string =>
  read(INDEX).replace(SCOPES_ARG, (_m, expr: string) => `scopes: skill.name === "${name}" ? [...${expr}, "${scope}"] : ${expr}`);

describe("eval fingerprints", { timeout: 120_000 }, () => {
  it("are deterministic, distinct per skill, and leave no worktree behind", () => {
    const repo = realRepo();
    const a = repo.fp(repo.first);
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(Object.keys(a.skills)).toEqual(["alpha", "beta", "gamma"]);
    expect(new Set(Object.values(a.skills)).size).toBe(3);
    expect(worktreeFingerprinter(repo.dir)(repo.first)).toEqual(a);
    expect(execFileSync("git", ["worktree", "list"], { cwd: repo.dir, encoding: "utf8" }).trim().split("\n")).toHaveLength(1);
  });

  it("a src/ edit that changes no rendered input selects no skill", () => {
    const repo = realRepo();
    const head = repo.commit({
      [INDEX]: `// A comment that changes nothing an eval sends.\n${read(INDEX)}`,
      "src/config.ts": `${read("src/config.ts")}\n// Another harmless comment.\n`,
    });
    const sel = selectAffected(repo.git, repo.first, head, repo.fp);
    expect(sel).toMatchObject({ method: "fingerprint", full: [], skills: [] });
    expect(sel.note).toBeUndefined();
  });

  it("a tool added for every skill selects every skill", () => {
    const repo = realRepo();
    const head = repo.commit({ [INDEX]: read(INDEX).replace('"quiver.memory"', '"quiver.memory", "quiver.campaigns"') });
    const sel = selectAffected(repo.git, repo.first, head, repo.fp);
    expect(sel).toMatchObject({ method: "fingerprint", full: [], skills: ["alpha", "beta", "gamma"] });
    expect(sel.why["alpha"]).toEqual(["its eval fingerprint changed"]);
  });

  it("a per-skill opt-in tool selects only the skills that opt in", () => {
    const repo = realRepo();
    const optIn = optInFor("beta");
    expect(optIn).not.toBe(read(INDEX));
    const head = repo.commit({ [INDEX]: optIn });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["beta"] });
  });

  it("a conventions edit selects every skill through the fingerprint", () => {
    const repo = realRepo();
    const head = repo.commit({ "skills/conventions/SKILL.md": skill("conventions", "none", "2") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a fixture workspace edit selects every skill through the fingerprint", () => {
    const repo = realRepo();
    const file = Object.keys(filesUnder(join(ROOT, "fixtures", "workspace")))[0]!;
    const head = repo.commit({ [file]: `${read(file).trimEnd()}\n\n` });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a grading change selects every skill through the fingerprint", () => {
    const repo = realRepo();
    const head = repo.commit({ [INDEX]: read(INDEX).replace('"not graded"', '"no grade"') });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("an agent loop change selects every skill through the fingerprint", () => {
    const repo = realRepo();
    const head = repo.commit({ [LOOP]: read(LOOP).replace("output: res.text,", "output: `Answer: ${res.text}`,") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("moving code into a new file selects no skill", () => {
    const repo = realRepo();
    const json = read("src/util/json.ts");
    const head = repo.commit({ "src/util/extract-json.ts": json, "src/util/json.ts": 'export { extractJson } from "./extract-json.ts";\n' });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: [] });
  });

  it("a change to what a tool writes selects the skills that have the tool", () => {
    const repo = realRepo();
    const head = repo.commit({ [WORK]: read(WORK).replace('ctx.write("remember", a);', 'ctx.write("remember", { ...a, probe: true });') });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a tool handler change selects every skill that has the tool, and no other", () => {
    const repo = realRepo({ [INDEX]: optInFor("beta", "quiver.propose") });
    const head = repo.commit({ [LIBRARY]: read(LIBRARY).replace("Invalid context field(s):", "Unknown context field(s):") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["beta"] });
    const shared = repo.commit({ [WORK]: read(WORK).replace("return { id, created: true, scope", "return { id, created: true, saved: true, scope") });
    expect(selectAffected(repo.git, head, shared, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a tool definition change selects only the skills whose tools render differently", () => {
    const repo = realRepo({ [INDEX]: optInFor("gamma", "quiver.propose") });
    const head = repo.commit({ [LIBRARY]: read(LIBRARY).replace("Propose changes to the product marketing context", "Suggest changes to the product marketing context") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["gamma"] });
  });

  it("a change to code the probe cannot run forces a full release", () => {
    const repo = realRepo();
    const head = repo.commit({ "src/gateway/index.ts": `${read("src/gateway/index.ts")}\nexport const PROBE_UNSEEN = 1;\n` });
    const sel = selectAffected(repo.git, repo.first, head, repo.fp);
    expect(sel).toMatchObject({ method: "fingerprint", skills: [] });
    expect(sel.full).toEqual(["the gateway's retries and spend caps changed (src/gateway/index.ts), which the eval fingerprint cannot check"]);
  });

  it("falls back to the path rule, and says so, when the base cannot be fingerprinted", () => {
    const repo = realRepo({ [INDEX]: null });
    const head = repo.commit({ [INDEX]: read(INDEX) });
    const sel = selectAffected(repo.git, repo.first, head, repo.fp);
    expect(sel.method).toBe("paths");
    expect(sel.note).toMatch(/^Could not fingerprint base [0-9a-f]{7} \(the probe failed at .*\)\. Using the path rule instead/);
    expect(sel.full.join()).toMatch(/eval harness or grader \(src\/\) changed: src\/eval\/index.ts/);
    const none = worktreeFingerprinter(repo.dir, join(repo.dir, "missing-probe.ts"))(head);
    expect(none).toEqual({ ok: false, reason: "this checkout has no src/release/fingerprint-probe.ts" });
  });

  it("verify accepts a changed-only record when only unrendered src/ code changed, and catches false fingerprints", () => {
    const repo = realRepo();
    const dir = join(repo.dir, "releases");
    const base = approveBase(dir, repo.git, repo.first, { by: "Tessa", reason: "first base", fingerprinter: repo.fp });
    expect(Object.keys(base.fingerprints ?? {})).toEqual(["alpha", "beta", "gamma"]);
    const head = repo.commit({ "src/config.ts": `${read("src/config.ts")}\n// harmless\n`, "skills/beta/SKILL.md": skill("beta", "none", "2") });
    const prints = repo.fp(head);
    if (!prints.ok) throw new Error(prints.reason);
    const record = {
      sha: head, created_at: "t", k: 3, harness: "claude-code" as const, scope: "changed" as const, base: repo.first, changed_skills: ["beta"],
      trees: Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(head, p)!])) as { skills: string; adapters: string; fixtures: string },
      skill_trees: skillTrees(repo.git, head), fingerprints: prints.skills,
      models: [], tokens: { input: 0, output: 0 }, cost_usd: 0, skills: { beta: { passed: true, cases: { "1": 3 } } },
      sealed: { count: 2, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64), run: [1], sample: 1 }, passed: true,
      approval: { sha: head, by: "Tessa", at: "t" },
    };
    writeRecord(dir, record);
    expect(verify(dir, head, repo.git, undefined, repo.fp)).toEqual({ ok: true, problems: [] });
    // Without fingerprints, the path rule sees a src/ change and asks for a full release.
    expect(verify(dir, head, repo.git).problems.join()).toMatch(/needs a full release/);
    writeRecord(dir, { ...record, fingerprints: { ...prints.skills, alpha: "0".repeat(64) } }, { force: true });
    expect(verify(dir, head, repo.git, undefined, repo.fp).problems).toEqual(["the record's eval fingerprints are not the commit's"]);
  });

  it("release --plan names only the skill whose eval input changed", async () => {
    const repo = realRepo();
    const lines: string[] = [];
    const deps = { out: (l: string) => lines.push(l), root: repo.dir, git: repo.git, env: {}, fingerprinter: repo.fp, detectClaude: () => ({ signedIn: true, planBilling: true }) };
    expect(await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps)).toBe(0);
    repo.commit({ [INDEX]: optInFor("gamma") });
    lines.length = 0;
    expect(await main(["release", "--plan"], deps)).toBe(0);
    expect(lines.slice(1, 5)).toEqual([
      "Compared by eval fingerprint: what each skill's evals send, what their tools return, and how runs are graded.",
      "Changed-only release: 1 of 3 skills.",
      "  gamma: its eval fingerprint changed",
      "Eval cases: 3 x k=3 = 9 runs.",
    ]);
  });
});

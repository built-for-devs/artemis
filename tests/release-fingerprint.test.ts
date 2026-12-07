// Eval fingerprints against real code: each test repo holds a copy of this repo's src/ and the
// fixture workspace, and the probe runs in temporary worktrees. The recording adapter answers
// every request, so no model is called and nothing leaves the machine.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { RELEASE_MODELS } from "../src/release/models.ts";
import { EVALUATED } from "../src/release/git.ts";
import { worktreeFingerprinter } from "../src/release/fingerprint.ts";
import { approveBase, writeRecord } from "../src/release/record.ts";
import { selectAffected, skillTrees } from "../src/release/scope.ts";
import { verify, verifyBootstrapBase } from "../src/release/verify.ts";
import { main } from "../src/program.ts";
import { ROOT } from "./helpers.ts";
import { BASE_FILES, gate, makeRepo, skill } from "./release-repo.ts";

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

const md = (name: string, meta: string, body = ""): string => `---\nname: ${name}\ndescription: "When the person wants ${name}."\nmetadata:\n${meta}---\n\n# ${name}\n${body}`;
const RUBRIC = "skills/alpha/references/launch-kit-rubric.md";
const TEMPLATE_RUBRIC = "skills/_template/references/deliverable-rubric.md";
/**
 * alpha scores against its own shipped rubric; beta reads rubrics generically (artemis-pulls
 * rubrics); gamma names the skill template; all three keep their adapters.
 */
const RUBRIC_CATALOG: Record<string, string> = {
  "skills/alpha/SKILL.md": md("alpha", '  artemis-adapters: "analytics (optional)"\n  artemis-output-type: "launch-kit"\n'),
  [RUBRIC]: readFileSync(join(ROOT, "skills/launch/references/launch-kit-rubric.md"), "utf8"),
  "skills/beta/SKILL.md": md("beta", '  artemis-adapters: "none"\n  artemis-pulls: "rubrics"\n'),
  "skills/gamma/SKILL.md": md("gamma", '  artemis-adapters: "crm, treg (optional)"\n', "Start from skills/_template/ for a new skill.\n"),
  [TEMPLATE_RUBRIC]: readFileSync(join(ROOT, TEMPLATE_RUBRIC), "utf8"),
};

/** The test catalog's skills and adapters, with this repo's real src/, fixture workspace and Claude Code harness. */
function realRepo(over: Record<string, string | null> = {}) {
  const catalog = Object.fromEntries(Object.entries(BASE_FILES).filter(([p]) => p.startsWith("skills/") || p.startsWith("adapters/")));
  const files: Record<string, string> = {
    ...catalog,
    ...filesUnder(join(ROOT, "src")),
    ...filesUnder(join(ROOT, "fixtures", "workspace")),
    ...filesUnder(join(ROOT, "scripts", "claude-code-eval")),
    ...RUBRIC_CATALOG,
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
const WORKSPACE = "src/eval/fake-quiver-workspace.ts";
/** The eval's scopes argument: `EVAL_SCOPES` on main, `evalScopes(skill)` once skills can opt in. */
const SCOPES_ARG = /scopes: (EVAL_SCOPES|evalScopes\(skill\))/;
/** The eval source with an extra tool scope for one skill only. */
const optInFor = (name: string, scope = "quiver.campaigns"): string =>
  read(INDEX).replace(SCOPES_ARG, (_m, expr: string) => `scopes: skill.name === "${name}" ? [...${expr}, "${scope}"] : ${expr}`);

describe("eval fingerprints", { timeout: 120_000 }, () => {
  it("are deterministic, distinct per skill, and leave no worktree behind", () => {
    const repo = realRepo();
    const a = repo.fp(repo.first);
    expect(a.ok ? "ok" : a.reason).toBe("ok");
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

  it("a tool handler change selects every skill: Claude Code serves every fake-Quiver tool to every skill", () => {
    const repo = realRepo({ [INDEX]: optInFor("beta", "quiver.propose") });
    const head = repo.commit({ [LIBRARY]: read(LIBRARY).replace("Invalid context field(s):", "Unknown context field(s):") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a tool outside the gateway scopes is probed through the Claude Code tool list", () => {
    // create_campaign is in no eval scope, so only the stdio list reaches it (review m7).
    const repo = realRepo();
    const head = repo.commit({ [WORK]: read(WORK).replace('ctx.write("create_campaign", a);', 'ctx.write("create_campaign", { ...a, mutated: true });') });
    expect(read(WORK)).toContain('ctx.write("create_campaign", a);');
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a list filter is probed with values that match the data", () => {
    // Dropping the segment filter changes nothing for a segment that matches no quote (review m4).
    const repo = realRepo();
    const filter = '(!a["segment"] || contains(q["segment"] ?? q.researchEntry["contactSegment"], String(a["segment"])))';
    expect(read(LIBRARY)).toContain(filter);
    const head = repo.commit({ [LIBRARY]: read(LIBRARY).replace(filter, "true") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta", "gamma"] });
  });

  it("a gateway-only tool definition change selects only the skills whose tools render differently", () => {
    // The opt-in scope changes what the gateway lists for gamma alone; Claude Code lists every tool either way.
    const repo = realRepo();
    const head = repo.commit({ [INDEX]: optInFor("gamma", "quiver.propose") });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: ["gamma"] });
  });

  it("a shipped rubric edit selects its skill and the skills that read rubrics generically", () => {
    // Claude Code loads every shipped rubric into the eval workspace (review m1).
    const repo = realRepo();
    const head = repo.commit({ [RUBRIC]: `${read("skills/launch/references/launch-kit-rubric.md")}extra line\n` });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta"] });
    expect(selectAffected(repo.git, repo.first, head, repo.fp).why["beta"]).toEqual(["its eval fingerprint changed"]);
  });

  it("a skill template edit selects the skills that read rubrics generically or name the template", () => {
    const repo = realRepo();
    const head = repo.commit({ [TEMPLATE_RUBRIC]: `${read(TEMPLATE_RUBRIC)}tweak\n` });
    expect(selectAffected(repo.git, repo.first, head, repo.fp)).toMatchObject({ full: [], skills: ["beta", "gamma"] });
  });

  it("how the Claude Code workspace adds rubrics and overlays is probed", () => {
    const repo = realRepo({ "skills/gamma/evals/fixtures/1.json": JSON.stringify({ _note: "one more audience", context: { productName: "Overlaid" } }) });
    const add = "const added = shipped.filter(";
    expect(read(WORKSPACE)).toContain(add);
    const noRubrics = repo.commit({ [WORKSPACE]: read(WORKSPACE).replace(add, "const added = [].filter(") });
    expect(selectAffected(repo.git, repo.first, noRubrics, repo.fp)).toMatchObject({ full: [], skills: ["alpha", "beta"] });
    const merge = "deepMerge(ws, overlay)";
    expect(read(WORKSPACE)).toContain(merge);
    const noOverlay = repo.commit({ [WORKSPACE]: read(WORKSPACE).replace(merge, "deepMerge(ws, { ...overlay, probe: true })") });
    // Each mutation against the first commit: the second file is read clean.
    expect(selectAffected(repo.git, repo.first, noOverlay, repo.fp)).toMatchObject({ full: [], skills: ["gamma"] });
  });

  it("only plugin.json fields Claude Code acts on force a full release", () => {
    const manifest = JSON.parse(read(".claude-plugin/plugin.json")) as Record<string, unknown>;
    const write = (m: Record<string, unknown>): string => `${JSON.stringify(m, null, 2)}\n`;
    const repo = realRepo({ ".claude-plugin/plugin.json": write(manifest) });
    const why = "the plugin manifest Claude Code loads changed (.claude-plugin/plugin.json), which the eval fingerprint cannot check";
    const metadata = repo.commit({ ".claude-plugin/plugin.json": write({ ...manifest, description: "Another description.", version: "9.9.9", author: { name: "Someone" }, homepage: "https://example.com", keywords: ["other"], license: "Apache-2.0" }) });
    expect(selectAffected(repo.git, repo.first, metadata, repo.fp)).toMatchObject({ method: "fingerprint", full: [], skills: [] });
    const skillsPath = repo.commit({ ".claude-plugin/plugin.json": write({ ...manifest, skills: ["./skills"] }) });
    expect(selectAffected(repo.git, repo.first, skillsPath, repo.fp).full).toEqual([why]);
    const mcp = repo.commit({ ".claude-plugin/plugin.json": write({ ...manifest, mcpServers: "./connectors/other.json" }) });
    expect(selectAffected(repo.git, repo.first, mcp, repo.fp).full).toEqual([why]);
    const added = repo.commit({ ".claude-plugin/plugin.json": write({ ...manifest, hooks: "./hooks/extra.json" }) });
    expect(selectAffected(repo.git, repo.first, added, repo.fp).full).toEqual([why]);
  });

  it("the plugin manifest, dependencies and spend caps force a full release; a version bump does not", () => {
    const repo = realRepo({ ".claude-plugin/plugin.json": '{ "name": "artemis" }\n', "package-lock.json": '{ "packages": { "": { "version": "1.0.0" }, "node_modules/zod": { "version": "4.0.0" } } }\n' });
    const bump = repo.commit({ "package.json": '{ "type": "module", "version": "9.9.9" }\n', "package-lock.json": '{ "packages": { "": { "version": "9.9.9" }, "node_modules/zod": { "version": "4.0.0" } } }\n' });
    expect(selectAffected(repo.git, repo.first, bump, repo.fp)).toMatchObject({ full: [], skills: [] });
    const deps = repo.commit({ "package.json": '{ "type": "module", "dependencies": { "zod": "^5" } }\n', "package-lock.json": '{ "packages": { "": {}, "node_modules/zod": { "version": "5.0.0" } } }\n', ".claude-plugin/plugin.json": '{ "name": "artemis2" }\n', "src/config.ts": read("src/config.ts").replace("perJobUsd: 2,", "perJobUsd: 1,") });
    expect(selectAffected(repo.git, bump, deps, repo.fp).full).toEqual([
      "the default spend caps changed (src/config.ts), which the eval fingerprint cannot check",
      "the plugin manifest Claude Code loads changed (.claude-plugin/plugin.json), which the eval fingerprint cannot check",
      "the runtime dependencies changed (package.json), which the eval fingerprint cannot check",
      "the locked dependencies changed (package-lock.json), which the eval fingerprint cannot check",
    ]);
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
    const noProbe = repo.commit({ ...Object.fromEntries(Object.keys(filesUnder(join(ROOT, "src", "release", "probe"))).map((p) => [p, null])) });
    expect(worktreeFingerprinter(repo.dir)(head, noProbe)).toEqual({ ok: false, reason: `${noProbe.slice(0, 7)} has no fingerprint probe (src/release/probe)` });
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
      sha: head, created_at: "t", k: 3, harness: "claude-code" as const, configured_models: { ...RELEASE_MODELS }, scope: "changed" as const, base: repo.first, changed_skills: ["beta"],
      trees: Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(head, p)!])) as { skills: string; adapters: string; fixtures: string },
      skill_trees: skillTrees(repo.git, head), fingerprints: prints.skills, probe: prints.probe,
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

  it("verify recomputes fingerprints with the record's own probe, so a newer probe never fails an older record", () => {
    const repo = realRepo();
    const dir = join(repo.dir, "releases");
    const head = repo.commit({ "skills/beta/SKILL.md": md("beta", '  artemis-adapters: "none"\n  artemis-pulls: "rubrics"\n', "v2\n") });
    const prints = repo.fp(head);
    if (!prints.ok) throw new Error(prints.reason);
    expect(prints.probe.commit).toBe(head);
    const record = {
      sha: head, created_at: "t", k: 3, harness: "claude-code" as const, configured_models: { ...RELEASE_MODELS }, scope: "all" as const,
      trees: Object.fromEntries(EVALUATED.map((p) => [p, repo.git.tree(head, p)!])) as { skills: string; adapters: string; fixtures: string },
      skill_trees: skillTrees(repo.git, head), fingerprints: prints.skills, probe: prints.probe,
      models: [], tokens: { input: 0, output: 0 }, cost_usd: 0,
      skills: { alpha: { passed: true, cases: { "1": 3, "2": 3 } }, beta: { passed: true, cases: { "1": 3 } }, gamma: { passed: true, cases: { "1": 3, "2": 3, "3": 3 } } },
      sealed: { count: 1, cases: { "1": 3 }, passed: true, manifest_sha256: "e".repeat(64) }, passed: true,
      approval: { sha: head, by: "Tessa", at: "t" },
    };
    writeRecord(dir, record);
    expect(verify(dir, head, repo.git, undefined, repo.fp).problems).toEqual([]);
    // A later commit improves the probe: what it hashes and its version both change.
    const runTs = "src/release/probe/run.ts";
    const better = read(runTs).replace(/PROBE_VERSION = \d+/, "PROBE_VERSION = 99").replace("claudeCode: cc });", "claudeCode: cc, improved: true });");
    expect(better).toContain("improved: true");
    const later = repo.commit({ [runTs]: better });
    const now = repo.fp(head, later);
    expect(now.ok && now.skills["alpha"] !== prints.skills["alpha"]).toBe(true);
    expect(verify(dir, head, repo.git, undefined, repo.fp)).toMatchObject({ ok: true, problems: [] });
    // A forged fingerprint on a full record is still caught.
    writeRecord(dir, { ...record, fingerprints: { ...prints.skills, gamma: "0".repeat(64) } }, { force: true });
    expect(verify(dir, head, repo.git, undefined, repo.fp).problems).toEqual(["the record's eval fingerprints are not the commit's"]);
  });

  it("verify checks a bootstrap base's fingerprints", () => {
    const repo = realRepo();
    const dir = join(repo.dir, "releases");
    const base = approveBase(dir, repo.git, repo.first, { by: "Tessa", reason: "first base", fingerprinter: repo.fp });
    expect(base.probe?.commit).toBe(repo.first);
    expect(verifyBootstrapBase(dir, repo.first, repo.git, repo.fp)).toMatchObject({ ok: true, problems: [] });
    const file = join(dir, `${repo.first}.json`);
    writeFileSync(file, JSON.stringify({ ...base, fingerprints: { ...base.fingerprints, beta: "1".repeat(64) } }));
    expect(verifyBootstrapBase(dir, repo.first, repo.git, repo.fp).problems).toEqual(["the record's eval fingerprints are not the commit's"]);
  });

  it("release --plan names only the skill whose eval input changed", async () => {
    const repo = realRepo({ "release-gate/gate.json": gate("alpha") });
    const lines: string[] = [];
    const deps = { out: (l: string) => lines.push(l), root: repo.dir, git: repo.git, env: {}, fingerprinter: repo.fp, detectClaude: () => ({ signedIn: true, planBilling: true }) };
    expect(await main(["approve-base", repo.first, "--by", "Tessa", "--reason", "first base"], deps)).toBe(0);
    repo.commit({ [INDEX]: optInFor("gamma") });
    lines.length = 0;
    expect(await main(["release", "--plan"], deps)).toBe(0);
    expect(lines.slice(1, 6)).toEqual([
      "Compared by eval fingerprint: what each skill's evals send, what their tools return, and how runs are graded.",
      "Changed-only release: 1 of 3 skills.",
      "  gamma: its eval fingerprint changed",
      "Never tested by any release: 2 skills.",
      "Eval cases: 3 x k=3 = 9 runs.",
    ]);
  });
});

// The `artemis` command tree: eval, release (and release status), approve, approve-base, verify.
// Built from injectable dependencies so tests can drive it with a fake gateway and a fake git.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { join, resolve } from "node:path";
import { Command } from "commander";
import { loadConfig, loadConfiguredModels, type ArtemisConfig } from "./config.ts";
import { ConfigError, errorMessage, isUsageLimit } from "./errors.ts";
import { formatEvalResult } from "./eval/index.ts";
import type { AdapterFactory } from "./gateway/index.ts";
import { claudeCodeHarness, DEFAULT_CONCURRENCY, gatewayHarness, HARNESSES, type Harness, type HarnessName } from "./harness.ts";
import { packageRoot } from "./paths.ts";
import { realGit, type Git } from "./release/git.ts";
import { approve, approveBase, assertReplaceable, formatStatus, isApproved, readRecord, resolveSha } from "./release/record.ts";
import { verify, verifyBootstrapBase } from "./release/verify.ts";
import { assertCleanTree, assertRunsOnly, release, runsOnly } from "./release/run.ts";
import { formatPlan, formatRunsOnlyPlan } from "./release/plan.ts";
import { RELEASE_MODELS } from "./release/models.ts";
import { worktreeFingerprinter, type Fingerprinter } from "./release/fingerprint.ts";
import { prepareRelease } from "./release/prepare.ts";
import { RUNS } from "./release/judge.ts";
import { assertBuilt, runningDist } from "./release/build.ts";
import { withRunLock } from "./release/lock.ts";
import { checkedJournal, fileJournal } from "./release/journal.ts";
import { DEFAULT_SEALED_SAMPLE, loadSealedCases, MIN_SEALED_SAMPLE, sealedManifest } from "./release/sealed.ts";
import { childEnv } from "../scripts/claude-code-eval/claude-cli.ts";
import { listSkills, resolvePluginPaths } from "./skills/loader.ts";

export interface ProgramDeps {
  out?: (line: string) => void;
  root?: string;
  git?: Git;
  env?: Record<string, string | undefined>;
  config?: (path?: string) => Promise<ArtemisConfig>;
  /** Gateway provider adapters (tests pass a fake; default calls the real providers). */
  adapterFactory?: AdapterFactory;
  /** Replaces the Claude Code harness (tests). A release passes its session and grader models, and its --concurrency. */
  claudeCode?: (print?: (line: string) => void, pluginDir?: string, models?: { model: string; graderModel: string }, concurrency?: number) => Harness;
  /** Whether `claude` is on PATH and signed in (tests pass a fake; default runs `claude auth status`). */
  detectClaude?: () => ClaudeLogin;
  /** Fingerprints a commit's skills (tests pass a fake; default runs the probe in a temporary worktree). */
  fingerprinter?: Fingerprinter;
  /** The built code a release runs from, checked against the commit; null when it runs from source (default: found from the running file). */
  dist?: string | null;
  /** Asks the person to confirm a release that spends money (tests pass a fake). */
  confirm?: (question: string) => Promise<boolean>;
}

export interface ClaudeLogin {
  signedIn: boolean;
  /** Signed in with a Claude plan (billed to the plan, not per token). */
  planBilling: boolean;
  /** The installed Claude Code version, such as "2.1.341". */
  version?: string;
}

/** Reads `claude auth status --json`. No model call; the child sees no API keys. */
export function detectClaudeLogin(env: Record<string, string | undefined> = process.env): ClaudeLogin {
  try {
    const res = spawnSync(env["CLAUDE_BIN"] ?? "claude", ["auth", "status", "--json"], { encoding: "utf8", timeout: 15_000, env: childEnv(env) });
    if (res.status !== 0 || !res.stdout) return { signedIn: false, planBilling: false };
    const status = JSON.parse(res.stdout) as { loggedIn?: unknown; authMethod?: unknown };
    const signedIn = status.loggedIn === true;
    const version = signedIn ? /\d+\.\d+\.\d+\S*/.exec(spawnSync(env["CLAUDE_BIN"] ?? "claude", ["--version"], { encoding: "utf8", timeout: 15_000, env: childEnv(env) }).stdout ?? "")?.[0] : undefined;
    return { signedIn, planBilling: signedIn && status.authMethod === "claude.ai", ...(version ? { version } : {}) };
  } catch {
    return { signedIn: false, planBilling: false };
  }
}

async function askOnTerminal(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) throw new ConfigError("this release calls models and costs money. Pass --yes to run it without asking, or --plan to see the plan only.");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await rl.question(question)).trim());
  } finally {
    rl.close();
  }
}

/** Stands in for an unset model while finding which models a person set explicitly. */
const UNSET = "\u0000unset";

/**
 * The session and grader models for `artemis eval --harness claude-code`: each one set in the
 * config file or the environment (ARTEMIS_MODEL_DRAFT, ARTEMIS_MODEL_JUDGE; the file wins, as in
 * loadConfig), else RELEASE_MODELS. Never left unset: the claude CLI's own default can be Opus.
 */
export async function claudeCodeEvalModels(configPath: string | undefined, env: Record<string, string | undefined>): Promise<{ model: string; graderModel: string; explicit: boolean }> {
  // With both variables set to UNSET, a model that comes back as anything else was set in the file.
  const file = await loadConfiguredModels(configPath, { ...env, ARTEMIS_MODEL_DRAFT: UNSET, ARTEMIS_MODEL_JUDGE: UNSET });
  const pick = (fromFile: string, envName: string): string | undefined => (fromFile !== UNSET ? fromFile : env[envName] || undefined);
  const draft = pick(file.draft, "ARTEMIS_MODEL_DRAFT");
  const judge = pick(file.judge, "ARTEMIS_MODEL_JUDGE");
  return { model: draft ?? RELEASE_MODELS.draft, graderModel: judge ?? RELEASE_MODELS.judge, explicit: Boolean(draft || judge) };
}

/** Environment variables that point eval at another catalog; a release refuses all of them. */
const TREE_OVERRIDES = ["ARTEMIS_SKILLS_DIR", "ARTEMIS_PLUGIN_DIR"] as const;

const real = (path: string): string => {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
};

function harnessName(value: string): HarnessName {
  if (!(HARNESSES as readonly string[]).includes(value)) throw new ConfigError(`--harness must be ${HARNESSES.join(" or ")}`);
  return value as HarnessName;
}

function positiveInt(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new ConfigError(`--${name} must be a positive integer`);
  return n;
}

export function buildProgram(deps: ProgramDeps = {}): Command {
  const out = deps.out ?? ((s: string) => void process.stdout.write(`${s}\n`));
  const root = deps.root ?? packageRoot();
  const env = deps.env ?? process.env;
  const dist = deps.dist === undefined ? runningDist() : deps.dist;
  const recordsDir = join(root, "releases");
  const plugin = resolvePluginPaths(env["ARTEMIS_SKILLS_DIR"] ?? root);
  const defaultFixtures = join(root, "fixtures", "workspace");

  const program = new Command()
    .name("artemis")
    .description("Checks for the Artemis catalog: run skill evals, record a release for a commit, approve it.")
    .option("-c, --config <path>", "config file merged over the environment (default ./artemis.config.ts when present)")
    .exitOverride()
    .configureOutput({ writeOut: (s) => out(s.trimEnd()), writeErr: (s) => out(s.trimEnd()) });

  let fingerprinterMemo: Fingerprinter | undefined;
  const fingerprinter = (): Fingerprinter => (fingerprinterMemo ??= deps.fingerprinter ?? worktreeFingerprinter(root));
  const config = (): Promise<ArtemisConfig> => (deps.config ?? ((p?: string) => loadConfig(p, env)))(program.opts<{ config?: string }>().config);
  /**
   * A release (pluginRoot set) runs RELEASE_MODELS for the session and the grader on both
   * harnesses, whatever the environment or config file says. `artemis eval` on the gateway uses
   * the config's models; on Claude Code it uses claudeCodeEvalModels and prints them.
   */
  const makeHarness = async (name: HarnessName, fixtures: string, print?: (line: string) => void, onGateway?: boolean, pluginRoot?: string, concurrency = DEFAULT_CONCURRENCY[name]): Promise<Harness> => {
    if (name === "claude-code") {
      let models: { model: string; graderModel: string } = { model: RELEASE_MODELS.draft, graderModel: RELEASE_MODELS.judge };
      if (!pluginRoot) {
        const picked = await claudeCodeEvalModels(program.opts<{ config?: string }>().config, env);
        models = { model: picked.model, graderModel: picked.graderModel };
        const why = picked.explicit ? "from your settings" : "the release models; set ARTEMIS_MODEL_DRAFT or ARTEMIS_MODEL_JUDGE to change them";
        out(`Models: session ${models.model}, grader ${models.graderModel} (${why}).`);
      }
      if (deps.claudeCode) return deps.claudeCode(print, pluginRoot, models, concurrency);
      return claudeCodeHarness({ fixtureDir: fixtures, ...(pluginRoot ? { pluginDir: pluginRoot } : {}), ...(print ? { print } : {}), ...models, concurrency, onRetry: out });
    }
    const cfg = await config();
    return gatewayHarness({
      config: pluginRoot ? { ...cfg, models: { ...cfg.models, draft: RELEASE_MODELS.draft, judge: RELEASE_MODELS.judge } } : cfg,
      fixtureDir: fixtures,
      concurrency,
      plugin: pluginRoot ? resolvePluginPaths(pluginRoot) : plugin,
      ...(deps.adapterFactory ? { adapterFactory: deps.adapterFactory } : {}),
      ...(onGateway ? { onResult: (r) => out(formatEvalResult(r)) } : {}),
    });
  };

  const skillNames = async (all: boolean | undefined, one: string | undefined, list?: string, from = plugin): Promise<string[]> => {
    const every = (await listSkills(from)).filter((n) => n !== "conventions");
    const picked = all ? every : list ? list.split(",").map((s) => s.trim()).filter(Boolean) : one ? [one] : [];
    for (const n of picked) if (!every.includes(n)) throw new ConfigError(`unknown skill ${n}`);
    return picked;
  };

  program
    .command("eval [skill]")
    .description("run a skill's evals against the fixture workspace and grade each assertion")
    .option("--all", "every skill")
    .option("--harness <name>", "gateway (model keys) or claude-code (your Claude login)", "gateway")
    .option("--fixtures <dir>", "fixture workspace", defaultFixtures)
    .action(async (skill: string | undefined, opts: { all?: boolean; harness: string; fixtures: string }) => {
      const name = harnessName(opts.harness);
      const names = await skillNames(opts.all, skill);
      if (names.length === 0) throw new ConfigError("name a skill or pass --all");
      const harness = await makeHarness(name, resolve(opts.fixtures), out, true);
      let failed = 0;
      let cost = 0;
      for (const n of names) {
        try {
          const run = await harness(n);
          cost += run.receipt.costUsd;
          const ok = run.cases.every((c) => !c.error && c.results.every((a) => a.pass));
          if (!ok) failed += 1;
          if (name === "claude-code") out(`${ok ? "PASS" : "FAIL"} ${n} ($${run.receipt.costUsd.toFixed(4)}, ${run.receipt.inputTokens} in / ${run.receipt.outputTokens} out, ${run.receipt.models.join(", ") || "default model"})`);
        } catch (err) {
          // Every other skill would fail the same way.
          if (isUsageLimit(err)) throw err;
          failed += 1;
          out(`FAIL ${n}: ${errorMessage(err)}`);
        }
      }
      out(`${names.length - failed} of ${names.length} skills passed; cost $${cost.toFixed(4)}`);
      process.exitCode = failed > 0 ? 1 : 0;
    });

  const rel = program
    .command("release")
    .description("run the evals of the skills changed since the last approved commit (or every skill with --full) k times, and write releases/<sha>.json for HEAD")
    .option("--k <n>", "runs per case; must be 3. A case passes on 2 of 3 runs, and its safety checks must pass in all 3", "3")
    .option("--sealed <path>", "sealed cases file or folder outside the repo (default $ARTEMIS_SEALED_CASES)")
    .option("--sealed-sample <n>", "sealed cases of other skills a changed-only release also runs; at least 5", String(DEFAULT_SEALED_SAMPLE))
    .option("--harness <name>", "auto (claude-code when signed in, else gateway), gateway (model keys) or claude-code (your Claude login)", "auto")
    .option("--base <sha>", "the approved commit to compare with (default: the newest approved ancestor of HEAD)")
    .option("--full", "run every skill and every sealed case")
    .option("--plan", "print what would run and the cost estimate, then stop; no model calls")
    .option("--yes", "run without asking for confirmation")
    .option("--skills <list>", "comma-separated skills; a narrowed record cannot be approved or committed")
    .option("--concurrency <n>", `eval cases running at once, over all skills and passes (default ${DEFAULT_CONCURRENCY["claude-code"]} on claude-code, ${DEFAULT_CONCURRENCY.gateway} on gateway)`)
    .option("--runs-only", "run the passes of --skills (or, with --sealed-only, of the sealed cases) and save them for a later release; writes no record")
    .option("--sealed-only", "with --runs-only: run every sealed case and no skill evals")
    .option("--force", "replace a full, changed-only or approved record for this commit")
    .action(async (opts: { k: string; sealed?: string; sealedSample: string; harness: string; base?: string; full?: boolean; plan?: boolean; yes?: boolean; skills?: string; force?: boolean; concurrency?: string; runsOnly?: boolean; sealedOnly?: boolean }) => {
      // A release evaluates exactly this repo at HEAD: no other catalog, plugin or fixture folder.
      for (const name of TREE_OVERRIDES) {
        if (env[name]) throw new ConfigError(`release refuses ${name}: it evaluates the skills/, adapters/ and fixtures/ of this repo at HEAD. Unset it.`);
      }
      const git = deps.git ?? realGit(root);
      if (real(git.root()) !== real(root)) throw new ConfigError(`${root} is not the git root (${git.root()}); run artemis release from the artemis repo`);
      const k = positiveInt(opts.k, "k");
      const sample = Number(opts.sealedSample);
      if (!Number.isInteger(sample) || sample < 0) throw new ConfigError("--sealed-sample must be a whole number, 0 or more");
      if (opts.full && opts.skills) throw new ConfigError("--full and --skills cannot be used together");
      const concurrency = opts.concurrency === undefined ? undefined : positiveInt(opts.concurrency, "concurrency");
      if (opts.sealedOnly && !opts.runsOnly) throw new ConfigError("--sealed-only needs --runs-only");
      if (opts.runsOnly) {
        if (Boolean(opts.skills) === Boolean(opts.sealedOnly)) throw new ConfigError("--runs-only needs either --skills <list> or --sealed-only");
        if (opts.full || opts.base || opts.force) throw new ConfigError("--runs-only writes no record, so it takes no --full, --base or --force");
      }
      const needsSealed = !opts.plan && (!opts.runsOnly || opts.sealedOnly);
      const login: ClaudeLogin = opts.harness === "auto" || opts.harness === "claude-code" ? (deps.detectClaude ?? (() => detectClaudeLogin(env)))() : { signedIn: false, planBilling: false };
      const name = opts.harness === "auto" ? (login.signedIn ? "claude-code" : "gateway") : harnessName(opts.harness);
      // Runs of named skills do not read the sealed cases.
      const sealedPath = opts.runsOnly && !opts.sealedOnly ? undefined : (opts.sealed ?? env["ARTEMIS_SEALED_CASES"]);
      if (!sealedPath && needsSealed) throw new ConfigError("no sealed cases: pass --sealed <path> or set ARTEMIS_SEALED_CASES to a file or folder outside the repo");
      const sealed = sealedPath ? loadSealedCases(sealedPath, git.root()) : null;
      const every = await skillNames(true, undefined, undefined, resolvePluginPaths(root));
      const only = opts.sealedOnly ? [] : opts.skills ? await skillNames(false, undefined, opts.skills, resolvePluginPaths(root)) : undefined;
      const prepared = prepareRelease({
        git, recordsDir, every, sealed, sample, k, harness: name, planBilling: name === "claude-code" && login.planBilling, fingerprinter: fingerprinter(), models: RELEASE_MODELS,
        ...(opts.base ? { base: opts.base } : {}), ...(opts.full ? { full: true } : {}), ...(only ? { only } : {}), ...(opts.plan ? { planOnly: true } : {}),
      });
      if (prepared.note) out(prepared.note);
      for (const line of opts.runsOnly ? formatRunsOnlyPlan(prepared.plan) : formatPlan(prepared.plan)) out(line);
      if (opts.harness === "auto" && name === "gateway") out("Claude Code is not signed in here, so the gateway runs this release with your model key.");
      if (env["ARTEMIS_MODEL_DRAFT"] || env["ARTEMIS_MODEL_JUDGE"]) out("Releases ignore ARTEMIS_MODEL_DRAFT, ARTEMIS_MODEL_JUDGE and the config file's models.");
      if (opts.plan) return;
      if (k !== RUNS) throw new ConfigError(`--k must be ${RUNS} for a release`);
      if (prepared.scope === "changed" && sample < MIN_SEALED_SAMPLE) throw new ConfigError(`--sealed-sample must be at least ${MIN_SEALED_SAMPLE} for a release`);
      const ask = async (question: string): Promise<boolean> => {
        if (opts.yes || (await (deps.confirm ?? askOnTerminal)(question))) return true;
        out("Stopped. Nothing ran.");
        process.exitCode = 1;
        return false;
      };
      const claudeVersion = name === "claude-code" && login.version ? { claudeVersion: login.version } : {};
      if (opts.runsOnly) {
        const what = { git, skills: prepared.skills, sealed: sealed ?? [] };
        assertRunsOnly(what);
        assertBuilt(dist, git, prepared.plan.head);
        const harness = await makeHarness(name, defaultFixtures, undefined, false, root, concurrency);
        const prints = fingerprinter()(prepared.plan.head);
        if (!(await ask("Run these evals? [y/N] "))) return;
        const ok = await withRunLock(git.sharedDir(), () => runsOnly({ ...what, head: prepared.plan.head, harness, harnessName: name, out, journal: checkedJournal(fileJournal(git.sharedDir()), () => assertBuilt(dist, git, prepared.plan.head)), configuredModels: { ...RELEASE_MODELS }, ...claudeVersion, ...(prints.ok ? { fingerprints: prints.skills } : {}) }));
        process.exitCode = ok ? 0 : 1;
        return;
      }
      // Before asking: a dirty tree or an existing record would stop the run after the question.
      assertCleanTree(git);
      assertReplaceable(recordsDir, git.head(), opts.force);
      assertBuilt(dist, git, prepared.plan.head);
      const harness = await makeHarness(name, defaultFixtures, undefined, false, root, concurrency);
      if (!(await ask("Run this release? [y/N] "))) return;
      const record = await withRunLock(git.sharedDir(), () => release({
        git, head: prepared.plan.head, harness, harnessName: name, skills: prepared.skills, scope: prepared.scope, sealed: sealed!, k, recordsDir, out,
        journal: checkedJournal(fileJournal(git.sharedDir()), () => assertBuilt(dist, git, prepared.plan.head)),
        ...(prepared.base ? { base: prepared.base } : {}), ...(prepared.changedScope ? { changedScope: prepared.changedScope } : {}), ...(prepared.sealedRun ? { sealedRun: prepared.sealedRun, sealedSample: sample } : {}), ...(opts.force ? { force: true } : {}),
        ...(prepared.fingerprints ? { fingerprints: prepared.fingerprints } : {}), ...(prepared.probe ? { probe: prepared.probe } : {}),
        configuredModels: { ...RELEASE_MODELS },
        ...claudeVersion,
      }));
      process.exitCode = record.passed ? 0 : 1;
    });

  rel
    .command("status <sha>")
    .description("say whether a commit is checked, approved, and so ships")
    .action((ref: string) => {
      let sha = ref;
      try {
        sha = resolveSha(recordsDir, ref);
      } catch {
        out(`${ref}: not checked, not approved`);
        process.exitCode = 1;
        return;
      }
      const record = readRecord(recordsDir, sha);
      out(formatStatus(record, sha));
      process.exitCode = isApproved(recordsDir, sha) ? 0 : 1;
    });

  program
    .command("verify <sha>")
    .description("exit 0 only when the commit's record passed every rule, is approved for that same sha, and matches the commit's trees and evals")
    .option("--sealed <path>", "also check the record ran this sealed set (default $ARTEMIS_SEALED_CASES when set)")
    .action((ref: string, opts: { sealed?: string }) => {
      let sha = ref;
      try {
        sha = resolveSha(recordsDir, ref);
      } catch (err) {
        out(`${ref}: ${errorMessage(err)}`);
        process.exitCode = 1;
        return;
      }
      const git = deps.git ?? realGit(root);
      const sealedPath = opts.sealed ?? env["ARTEMIS_SEALED_CASES"];
      const cases = sealedPath ? loadSealedCases(sealedPath, git.root()) : undefined;
      const verdict = verify(recordsDir, sha, git, cases ? { ...sealedManifest(cases), cases } : undefined, fingerprinter());
      for (const p of verdict.problems) out(`${sha}: ${p}`);
      for (const n of verdict.notes ?? []) out(`${sha}: note: ${n}`);
      out(verdict.ok ? `${sha}: verified` : `${sha}: not verified`);
      process.exitCode = verdict.ok ? 0 : 1;
    });

  program
    .command("approve <sha>")
    .description("store a person's approval with the check record of that exact commit")
    .requiredOption("--by <name>", "who approves")
    .option("--force", "replace an existing approval")
    .action((ref: string, opts: { by: string; force?: boolean }) => {
      const record = approve(recordsDir, ref, { by: opts.by, git: deps.git ?? realGit(root), ...(opts.force ? { force: true } : {}) });
      out(`approved ${record.sha} by ${record.approval?.by}; commit releases/${record.sha}.json`);
    });

  program
    .command("approve-base <sha>")
    .description("accept a commit without eval results as the first base for changed-only releases; it never ships on its own")
    .requiredOption("--by <name>", "who accepts it")
    .requiredOption("--reason <text>", "why this commit is accepted without results")
    .action((ref: string, opts: { by: string; reason: string }) => {
      const git = deps.git ?? realGit(root);
      const record = approveBase(recordsDir, git, ref, { by: opts.by, reason: opts.reason, fingerprinter: fingerprinter() });
      if (!record.fingerprints) out("Could not take eval fingerprints of this commit; releases against it use the path rule.");
      const check = verifyBootstrapBase(recordsDir, record.sha, git);
      for (const p of check.problems) out(`${record.sha}: ${p}`);
      out(`accepted ${record.sha} as a bootstrap base by ${record.approval.by}; commit releases/${record.sha}.json. It does not ship; changed-only releases can now compare with it.`);
      process.exitCode = check.ok ? 0 : 1;
    });

  return program;
}

/** Parses argv and runs; returns the exit code instead of exiting. */
export async function main(argv: string[], deps: ProgramDeps = {}): Promise<number> {
  const out = deps.out ?? ((s: string) => void process.stdout.write(`${s}\n`));
  process.exitCode = 0;
  try {
    await buildProgram({ ...deps, out }).parseAsync(argv, { from: "user" });
    return Number(process.exitCode ?? 0);
  } catch (err) {
    const e = err as { code?: string; exitCode?: number };
    if (typeof e.code === "string" && e.code.startsWith("commander.")) return e.exitCode ?? 1;
    out(`artemis: ${errorMessage(err)}`);
    return 1;
  }
}

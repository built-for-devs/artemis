// The `artemis` command tree: eval, release (and release status), approve. Built from
// injectable dependencies so tests can drive it with a fake gateway and a fake git.
import { realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { Command } from "commander";
import { loadConfig, type ArtemisConfig } from "./config.ts";
import { ConfigError, errorMessage } from "./errors.ts";
import { formatEvalResult } from "./eval/index.ts";
import type { AdapterFactory } from "./gateway/index.ts";
import { claudeCodeHarness, gatewayHarness, HARNESSES, type Harness, type HarnessName } from "./harness.ts";
import { packageRoot } from "./paths.ts";
import { realGit, type Git } from "./release/git.ts";
import { approve, formatStatus, isApproved, readRecord, resolveSha } from "./release/record.ts";
import { verify } from "./release/verify.ts";
import { release } from "./release/run.ts";
import { loadSealedCases, sealedManifest } from "./release/sealed.ts";
import { listSkills, resolvePluginPaths } from "./skills/loader.ts";

export interface ProgramDeps {
  out?: (line: string) => void;
  root?: string;
  git?: Git;
  env?: Record<string, string | undefined>;
  config?: (path?: string) => Promise<ArtemisConfig>;
  /** Gateway provider adapters (tests pass a fake; default calls the real providers). */
  adapterFactory?: AdapterFactory;
  /** Replaces the Claude Code harness (tests). */
  claudeCode?: (print?: (line: string) => void, pluginDir?: string) => Harness;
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
  const recordsDir = join(root, "releases");
  const plugin = resolvePluginPaths(env["ARTEMIS_SKILLS_DIR"] ?? root);
  const defaultFixtures = join(root, "fixtures", "workspace");

  const program = new Command()
    .name("artemis")
    .description("Checks for the Artemis catalog: run skill evals, record a release for a commit, approve it.")
    .option("-c, --config <path>", "config file merged over the environment (default ./artemis.config.ts when present)")
    .exitOverride()
    .configureOutput({ writeOut: (s) => out(s.trimEnd()), writeErr: (s) => out(s.trimEnd()) });

  const config = (): Promise<ArtemisConfig> => (deps.config ?? ((p?: string) => loadConfig(p, env)))(program.opts<{ config?: string }>().config);

  const makeHarness = async (name: HarnessName, fixtures: string, print?: (line: string) => void, onGateway?: boolean, pluginRoot?: string): Promise<Harness> => {
    if (name === "claude-code") {
      return deps.claudeCode ? deps.claudeCode(print, pluginRoot) : claudeCodeHarness({ fixtureDir: fixtures, ...(pluginRoot ? { pluginDir: pluginRoot } : {}), ...(print ? { print } : {}) });
    }
    return gatewayHarness({
      config: await config(),
      fixtureDir: fixtures,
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
          failed += 1;
          out(`FAIL ${n}: ${errorMessage(err)}`);
        }
      }
      out(`${names.length - failed} of ${names.length} skills passed; cost $${cost.toFixed(4)}`);
      process.exitCode = failed > 0 ? 1 : 0;
    });

  const rel = program
    .command("release")
    .description("run every skill's evals k times and the sealed cases, and write releases/<sha>.json for HEAD")
    .option("--k <n>", "runs per case; a case passes only when every run passes", "3")
    .option("--sealed <path>", "sealed cases file or folder outside the repo (default $ARTEMIS_SEALED_CASES)")
    .option("--harness <name>", "gateway (model keys) or claude-code (your Claude login)", "gateway")
    .option("--skills <list>", "comma-separated skills; a narrowed record cannot be approved or committed")
    .option("--force", "replace a full or approved record for this commit")
    .action(async (opts: { k: string; sealed?: string; harness: string; skills?: string; force?: boolean }) => {
      // A release evaluates exactly this repo at HEAD: no other catalog, plugin or fixture folder.
      for (const name of TREE_OVERRIDES) {
        if (env[name]) throw new ConfigError(`release refuses ${name}: it evaluates the skills/, adapters/ and fixtures/ of this repo at HEAD. Unset it.`);
      }
      const git = deps.git ?? realGit(root);
      if (real(git.root()) !== real(root)) throw new ConfigError(`${root} is not the git root (${git.root()}); run artemis release from the artemis repo`);
      const k = positiveInt(opts.k, "k");
      const name = harnessName(opts.harness);
      const sealedPath = opts.sealed ?? env["ARTEMIS_SEALED_CASES"];
      if (!sealedPath) throw new ConfigError("no sealed cases: pass --sealed <path> or set ARTEMIS_SEALED_CASES to a file or folder outside the repo");
      const sealed = loadSealedCases(sealedPath, git.root());
      const skills = await skillNames(!opts.skills, undefined, opts.skills, resolvePluginPaths(root));
      const harness = await makeHarness(name, defaultFixtures, undefined, false, root);
      const record = await release({ git, harness, harnessName: name, skills, scope: opts.skills ? skills : "all", sealed, k, recordsDir, out, ...(opts.force ? { force: true } : {}) });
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
      const manifest = sealedPath ? sealedManifest(loadSealedCases(sealedPath, git.root())) : undefined;
      const verdict = verify(recordsDir, sha, git, manifest);
      for (const p of verdict.problems) out(`${sha}: ${p}`);
      out(verdict.ok ? `${sha}: verified` : `${sha}: not verified`);
      process.exitCode = verdict.ok ? 0 : 1;
    });

  program
    .command("approve <sha>")
    .description("store a person's approval with the check record of that exact commit")
    .requiredOption("--by <name>", "who approves")
    .option("--force", "replace an existing approval")
    .action((ref: string, opts: { by: string; force?: boolean }) => {
      const record = approve(recordsDir, ref, { by: opts.by, ...(opts.force ? { force: true } : {}) });
      out(`approved ${record.sha} by ${record.approval?.by}; commit releases/${record.sha}.json`);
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

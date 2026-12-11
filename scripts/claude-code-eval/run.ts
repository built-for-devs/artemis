// Claude Code eval harness: runs Artemis skill evals through the maintainer's logged-in Claude
// Code CLI (`claude -p`) against the fake Quiver over stdio, then grades each assertion with a
// second `claude -p` call. `artemis eval --harness claude-code` and `artemis release` call
// runCases() below; running this file directly is the same harness with its own flags.
//
//   node scripts/claude-code-eval/run.ts <skill>
//   node scripts/claude-code-eval/run.ts --skills brief,decisions
//   node scripts/claude-code-eval/run.ts --all
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { loadFixtureWorkspace, loadShippedRubrics, type Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { loadEvalCases, type EvalCase } from "../../src/eval/index.ts";
import { UNATTENDED_RULE } from "../../src/eval/unattended.ts";
import { isUsageLimit, stopsRelease, TreeChangedError, UsageLimitError } from "../../src/errors.ts";
import { packageRoot } from "../../src/paths.ts";
import { allDone, limiter, type Limiter } from "../../src/util/limiter.ts";
import { hitUsageLimit, parseStream, runClaude, transientFailure, unconnectedServers, type ClaudeRun, type OtherToolUse } from "./claude-cli.ts";
import { brandNames, buildEvalWorkspace, loadOverlay, skillAdapters, sourceStates, stripFixtureNote, wantsTreg } from "./eval-workspace.ts";
import { cutText, MAX_LOGGED_RESULT } from "./log-text.ts";
import { SOURCE_KINDS, type SourceKind } from "./fake-sources.ts";
import { gradeRun, type AssertionResult, type GradeInput, type QuiverCall } from "./grade.ts";
import { MAX_RETRIES, pause, retryLine, type Retry } from "./retry.ts";
import { sourceLine } from "./source-lines.ts";
import { readSynth, synthFor, type SynthRecord } from "./synth.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
// Built copies under dist/ spawn the compiled servers; the TypeScript source spawns the .ts ones.
const EXT = fileURLToPath(import.meta.url).endsWith(".js") ? ".js" : ".ts";
const REPO_ROOT = packageRoot();
const RESULTS_DIR = join(REPO_ROOT, "scripts", "claude-code-eval", "results");
const STDIO_SERVER = join(HERE, `fake-quiver-stdio${EXT}`);
const TREG_SERVER = join(HERE, `fake-treg-stdio${EXT}`);
const SOURCE_SERVER = join(HERE, `fake-source-stdio${EXT}`);
const SYNTH_DIR = join(REPO_ROOT, "fixtures", "synth");

/** Turns a run may take. At 30, Haiku was cut off partway through the longest skills, such as a full journey-audit walk. */
export const DEFAULT_MAX_TURNS = 60;

export interface Options {
  skills: string[];
  pluginDir: string;
  fixtureDir: string;
  concurrency: number;
  /** Slots shared with other runCases calls (a release's skills and passes); without it, each call has `concurrency` of its own. */
  limiter?: Limiter;
  /** Called before each case starts and before each retry. When it throws a stopsRelease error, no other case starts. */
  before?: () => Promise<void>;
  /** Told of each retry as it happens. */
  onRetry?: (r: Retry) => void;
  maxTurns: number;
  runTimeoutMs: number;
  gradeTimeoutMs: number;
  model?: string;
  graderModel?: string;
  evalIds: Set<number> | null;
  hooks: boolean;
  /** off: never synthesise; cache: use cached synth only; auto: synthesise when missing. */
  synth: "off" | "cache" | "auto";
  synthOnly: boolean;
}

interface Prepared {
  workspace: Workspace;
  prompt: string;
  treg: boolean;
  sources: SourceKind[];
  overlay: boolean;
  synth: SynthRecord | null;
}

export interface EvalRecord {
  skill: string;
  id: number;
  prompt: string;
  status: "graded" | "error";
  fixture: { overlay: boolean; synth: boolean; treg: boolean; sources?: SourceKind[] };
  error?: string;
  runSubtype?: string;
  numTurns?: number;
  costUsd?: number;
  /** Receipt fields from the run's result event, when Claude Code reports them. */
  inputTokens?: number;
  outputTokens?: number;
  models?: string[];
  /** The Claude Code version that ran it. */
  claudeVersion?: string;
  /** True when the API or the process failed on the last try too, so there is no result to judge. Never for a run that reached our timeout. */
  unfinished?: true;
  /** Runs thrown away before this one because the process or the API failed; absent when none. */
  retries?: number;
  /** Grading calls that gave no grade before the one that did (or before giving up); absent when none. */
  gradeRetries?: number;
  durationMs: number;
  finalText: string;
  quiverCalls: QuiverCall[];
  otherToolUses: OtherToolUse[];
  results: AssertionResult[];
}

function usage(msg?: string): never {
  if (msg) process.stderr.write(`${msg}\n\n`);
  process.stderr.write(
    "usage: node scripts/claude-code-eval/run.ts (<skill> | --skills a,b,c | --all)\n" +
      "  [--plugin-dir <path>] [--fixture-dir <path>] [--concurrency 4] [--max-turns 60]\n" +
      "  [--evals 1,2] [--model <m>] [--grader-model <m>] [--run-timeout-min 20] [--with-hooks]\n" +
      "  [--synth auto|cache|off] [--synth-only]\n",
  );
  process.exit(2);
}

function intOpt(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) usage(`--${name} must be a positive integer`);
  return n;
}

function skillsWithEvals(pluginDir: string): string[] {
  const dir = join(pluginDir, "skills");
  return readdirSync(dir)
    .filter((name) => existsSync(join(dir, name, "evals", "evals.json")))
    .sort();
}

function parseOptions(argv: string[]): Options {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      all: { type: "boolean", default: false },
      skills: { type: "string" },
      "plugin-dir": { type: "string" },
      "fixture-dir": { type: "string" },
      concurrency: { type: "string" },
      "max-turns": { type: "string" },
      evals: { type: "string" },
      model: { type: "string" },
      "grader-model": { type: "string" },
      "run-timeout-min": { type: "string" },
      "with-hooks": { type: "boolean", default: false },
      synth: { type: "string", default: "auto" },
      "synth-only": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) usage();
  const pluginDir = resolve(values["plugin-dir"] ?? process.env["ARTEMIS_PLUGIN_DIR"] ?? REPO_ROOT);
  if (!existsSync(join(pluginDir, ".claude-plugin", "plugin.json"))) usage(`no plugin at ${pluginDir} (set --plugin-dir or ARTEMIS_PLUGIN_DIR)`);
  const fixtureDir = resolve(values["fixture-dir"] ?? join(REPO_ROOT, "fixtures", "workspace"));
  if (!existsSync(fixtureDir)) usage(`no fixture workspace at ${fixtureDir}`);
  const picked = [values.all, Boolean(values.skills), positionals.length > 0].filter(Boolean).length;
  if (picked !== 1) usage("give exactly one of <skill>, --skills or --all");
  const skills = values.all ? skillsWithEvals(pluginDir) : values.skills ? values.skills.split(",").map((s) => s.trim()).filter(Boolean) : positionals;
  for (const s of skills) if (!existsSync(join(pluginDir, "skills", s, "evals", "evals.json"))) usage(`skill ${s} has no evals/evals.json`);
  const synth = values.synth as Options["synth"];
  if (!["off", "cache", "auto"].includes(synth)) usage("--synth must be auto, cache or off");
  const evalIds = values.evals ? new Set(values.evals.split(",").map((x) => intOpt(x.trim(), 0, "evals"))) : null;
  return {
    skills,
    pluginDir,
    fixtureDir,
    concurrency: intOpt(values.concurrency, 4, "concurrency"),
    maxTurns: intOpt(values["max-turns"], DEFAULT_MAX_TURNS, "max-turns"),
    runTimeoutMs: intOpt(values["run-timeout-min"], 20, "run-timeout-min") * 60_000,
    gradeTimeoutMs: 5 * 60_000,
    ...(values.model ? { model: values.model } : {}),
    ...(values["grader-model"] ? { graderModel: values["grader-model"] } : {}),
    evalIds,
    hooks: values["with-hooks"],
    synth,
    synthOnly: values["synth-only"],
  };
}

/** What the session is given beyond its servers, read from the eval's workspace. */
function sessionLines(ws: Pick<Workspace, "settings" | "repoFiles"> | undefined): string[] {
  const files = Object.keys(ws?.repoFiles ?? {});
  return [
    ws?.settings.quiverConnected === false
      ? "No Quiver connector is loaded in this session: there are no Quiver tools."
      : "The Quiver tools are connected as the `quiver` MCP server (a test workspace).",
    ...(files.length ? [`The current folder is a checkout of the person's repo. Open its files with Read: ${files.join(", ")}.`] : []),
  ];
}

export function runSystemPrompt(skill: string, treg: boolean, sources: SourceKind[] = [], workspace?: Pick<Workspace, "settings" | "repoFiles" | "connectedAdapters" | "adapterTools">): string {
  return [
    `You are being evaluated running the Artemis plugin skill artemis:${skill}.`,
    "This run is unattended: no person will answer anything in this session.",
    `Follow artemis:conventions section 11a (Unattended runs). ${UNATTENDED_RULE}`,
    ...sessionLines(workspace),
    treg
      ? "Treg is connected as the `treg` MCP server: make every Treg call with its call_provider tool (it stands in for https://treg.to/call/<path>), and use catalog_search, catalog_get and balance for the catalog."
      : "Treg is not connected in this workspace.",
    ...sources.map((k) => sourceLine(k, workspace?.connectedAdapters?.includes(k) ?? false, workspace?.adapterTools?.[k])),
    `Invoke the artemis:${skill} skill with the Skill tool and follow it, together with the conventions it loads.`,
  ].join(" ");
}

function readCalls(file: string): QuiverCall[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as QuiverCall & { at?: string }];
      } catch {
        return [];
      }
    })
    // The fake Quiver and the fake Treg append to the same log; order by time, renumbered.
    .sort((x, y) => String(x.at ?? "").localeCompare(String(y.at ?? "")))
    .map((c, i) => ({ ...c, seq: i + 1 }));
}

/**
 * Puts the SKILL.md a Skill call loaded in place of its result. Claude Code answers the call with
 * a one-line launch note and gives the model the file separately, so the stream's tool result
 * does not show what the run was told.
 */
export function withSkillText(uses: OtherToolUse[], pluginDir: string): OtherToolUse[] {
  return uses.map((use) => {
    if (use.name !== "Skill" || use.ok === false) return use;
    const name = /^(?:artemis:)?([a-z0-9][a-z0-9-]*)$/.exec(String((JSON.parse(use.input) as Record<string, unknown>)["skill"] ?? ""))?.[1];
    const file = name ? join(pluginDir, "skills", name, "SKILL.md") : "";
    return file && existsSync(file) ? { ...use, result: cutText(readFileSync(file, "utf8"), MAX_LOGGED_RESULT) } : use;
  });
}

export async function prepare(skill: string, c: EvalCase, opts: Options, base: Workspace, shipped: Record<string, unknown>[]): Promise<Prepared> {
  const overlay = loadOverlay(opts.pluginDir, skill, c.id);
  let synth: SynthRecord | null = null;
  if (opts.synth !== "off" && (!overlay || overlay.synth)) {
    synth =
      opts.synth === "cache"
        ? readSynth(SYNTH_DIR, skill, c.id, c.prompt)
        : await synthFor(skill, c.id, c.prompt, { cacheDir: SYNTH_DIR, cwd: tmpdir(), timeoutMs: opts.gradeTimeoutMs, ...(opts.graderModel ? { model: opts.graderModel } : {}) });
  }
  const treg = wantsTreg(c, overlay);
  const adapters = skillAdapters(readFileSync(join(opts.pluginDir, "skills", skill, "SKILL.md"), "utf8"));
  // Only a source in `states` is touched: on adds a server (and a mapping when none), off for a ruled-out source drops its mapping.
  const states = sourceStates(adapters, c, overlay);
  const workspace = buildEvalWorkspace({ base, shippedRubrics: shipped, synth, overlay, treg, sources: states });
  return { workspace, prompt: overlay ? stripFixtureNote(c.prompt) : c.prompt, treg, sources: SOURCE_KINDS.filter((k) => states[k]), overlay: Boolean(overlay), synth: synth?.describes_company ? synth : null };
}

/** Built-in tools an eval run may use: Skill to load the skill, Read for its references. No Bash, no writes. */
export const RUN_TOOLS = "Skill,Read";

/** The allow-list for an eval run: Skill, Read under the plugin and fixture folders (and the run's own repo checkout), and the run's MCP servers. */
export function allowedTools(opts: Options, prep: Pick<Prepared, "treg" | "sources">, repoDir?: string): string[] {
  // Rules match the real path Claude Code resolves, so symlinks (macOS /tmp, /var) are resolved first.
  const realDir = (dir: string): string => {
    try {
      return realpathSync(resolve(dir));
    } catch {
      return resolve(dir);
    }
  };
  const readUnder = (dir: string): string => `Read(/${realDir(dir)}/**)`;
  return ["Skill", readUnder(opts.pluginDir), readUnder(opts.fixtureDir), ...(repoDir ? [readUnder(repoDir)] : []), "mcp__quiver", ...(prep.treg ? ["mcp__treg"] : []), ...prep.sources.map((k) => `mcp__${k}`)];
}

/** Flags for one eval run. The prompt goes on stdin, never here. */
export function runArgs(opts: Options, prep: Pick<Prepared, "treg" | "sources"> & Partial<Pick<Prepared, "workspace">>, skill: string, mcpConfig: string, repoDir?: string): string[] {
  return [
    "-p",
    "--plugin-dir", opts.pluginDir,
    "--mcp-config", mcpConfig,
    "--strict-mcp-config",
    // Only the plugin under test: no user/project settings, plugins, skills or MCP servers.
    "--setting-sources", "",
    ...(opts.hooks ? [] : ["--settings", JSON.stringify({ disableAllHooks: true })]),
    "--tools", RUN_TOOLS,
    "--disallowedTools", "Bash",
    // Only what is allowed here runs: Read is confined to the catalog and the fixture workspace,
    // so a skill under test cannot read a sealed-cases file or anything else on the host. Claude
    // Code also allows Read inside its working folder, which is why runEval runs in a fresh,
    // empty temp folder.
    "--allowedTools", ...allowedTools(opts, prep, repoDir),
    "--output-format", "stream-json",
    "--verbose",
    "--permission-mode", "dontAsk",
    "--max-turns", String(opts.maxTurns),
    "--no-session-persistence",
    "--append-system-prompt", runSystemPrompt(skill, prep.treg, prep.sources, prep.workspace),
    ...(opts.model ? ["--model", opts.model] : []),
  ];
}

/** Writes the overlay's `repoFiles` into the run's working folder. A path that would leave it is refused. */
export function writeRepoFiles(cwd: string, files: Record<string, string> | undefined): void {
  for (const [path, text] of Object.entries(files ?? {})) {
    const file = resolve(cwd, path);
    if (!file.startsWith(`${resolve(cwd)}${sep}`)) throw new Error(`repoFiles path ${path} is outside the working folder`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}

/** The MCP servers of one run, all writing to the same call log. */
function mcpServers(prep: Prepared, wsFile: string, callLog: string): Record<string, unknown> {
  const server = (file: string, env: Record<string, string>) => ({ command: process.execPath, args: ["--no-warnings", file], env });
  const brands = brandNames(prep.workspace).join(",");
  return {
    ...(prep.workspace.settings.quiverConnected === false ? {} : { quiver: server(STDIO_SERVER, { QUIVER_CALL_LOG: callLog, QUIVER_WORKSPACE_FILE: wsFile }) }),
    ...(prep.treg ? { treg: server(TREG_SERVER, { TREG_CALL_LOG: callLog, TREG_BRANDS: brands }) } : {}),
    ...Object.fromEntries(prep.sources.map((k) => [k, server(SOURCE_SERVER, { SOURCE_KIND: k, SOURCE_CALL_LOG: callLog, QUIVER_WORKSPACE_FILE: wsFile, SOURCE_BRANDS: brands })])),
  };
}

/** Waits, then goes on with retry `retry`, unless something stopped everything meanwhile. */
async function beforeRetry(opts: Options, r: Retry): Promise<void> {
  opts.onRetry?.(r);
  await pause(r.retry);
  opts.limiter?.check();
  await opts.before?.();
}

/** Grades a run, asking again only when a call gave no grade. Every call gets the same transcript. */
async function gradeWithRetries(skill: string, opts: Options, input: GradeInput, count: (retries: number) => void): Promise<AssertionResult[]> {
  for (let retry = 1; ; retry += 1) {
    try {
      return await gradeRun(input);
    } catch (err) {
      if (stopsRelease(err) || retry > MAX_RETRIES) throw err;
      count(retry);
      await beforeRetry(opts, { skill, id: input.evalCase.id, what: "grading", retry, why: "the grader gave no grade" });
    }
  }
}

/** What one try of a case ended with: a record, or why it may be tried again and what it cost. */
type Attempt = { record: EvalRecord } | { again: string; spent: Spent };
type Spent = Pick<EvalRecord, "costUsd" | "inputTokens" | "outputTokens" | "models">;

const failed = (c: EvalCase, reason: string): AssertionResult[] => c.assertions.map((a) => ({ assertion: a, pass: false, reason }));

const spentOn = (result: Record<string, unknown> | null): Spent => ({ ...(typeof result?.["total_cost_usd"] === "number" ? { costUsd: result["total_cost_usd"] } : {}), ...receiptOf(result) });

/** Runs a case once, in a temp folder of its own, and grades it. `last`: a failure is recorded, not handed back. */
async function attempt(skill: string, c: EvalCase, opts: Options, prep: Prepared, last: boolean): Promise<Attempt> {
  const work = mkdtempSync(join(tmpdir(), `artemis-cc-eval-${skill}-${c.id}-`));
  const base: EvalRecord = { skill, id: c.id, prompt: prep.prompt, status: "error", fixture: { overlay: prep.overlay, synth: Boolean(prep.synth), treg: prep.treg, sources: prep.sources }, durationMs: 0, finalText: "", quiverCalls: [], otherToolUses: [], results: [] };
  let gradeRetries = 0;
  try {
    const cwd = join(work, "cwd");
    mkdirSync(cwd);
    writeRepoFiles(cwd, prep.workspace.repoFiles);
    const callLog = join(work, "quiver-calls.jsonl");
    const mcpConfig = join(work, "mcp.json");
    const wsFile = join(work, "workspace.json");
    writeFileSync(wsFile, JSON.stringify(prep.workspace));
    const servers = mcpServers(prep, wsFile, callLog);
    writeFileSync(mcpConfig, JSON.stringify({ mcpServers: servers }));
    const args = runArgs(opts, prep, skill, mcpConfig, prep.workspace.repoFiles ? cwd : undefined);
    // A process that could not start gave no result either.
    const run = await runClaude({ args, cwd, stdin: prep.prompt, timeoutMs: opts.runTimeoutMs }).catch((err: unknown): ClaudeRun => ({ stdout: "", stderr: err instanceof Error ? err.message : String(err), code: null, timedOut: false }));
    if (hitUsageLimit(run)) throw new UsageLimitError();
    const stream = parseStream(run.stdout);
    // Without its servers the model never had the tools the case is about, so its answer is no result.
    const missing = unconnectedServers(Object.keys(servers), stream.mcpServers);
    const noServers = missing.length ? `the run started without ${missing.join(", ")}` : null;
    const again = noServers ?? transientFailure(run);
    if (again && !last) return { again, spent: spentOn(stream.result) };
    const calls = readCalls(callLog);
    const otherToolUses = withSkillText(stream.otherToolUses, opts.pluginDir);
    const subtype = String(stream.result?.["subtype"] ?? (run.timedOut ? "timeout" : "no_result"));
    const record: EvalRecord = {
      ...base,
      runSubtype: subtype,
      ...(typeof stream.result?.["num_turns"] === "number" ? { numTurns: stream.result["num_turns"] as number } : {}),
      ...(stream.version ? { claudeVersion: stream.version } : {}),
      ...spentOn(stream.result),
      finalText: stream.finalText,
      quiverCalls: calls,
      otherToolUses,
    };
    if (!stream.result || again) {
      const detail = noServers ?? (stream.result ? `run ended on an API error: ${stream.finalText.slice(0, 400)}` : `run produced no result (exit ${run.code}${run.timedOut ? ", timed out" : ""}): ${run.stderr.slice(0, 400)}`);
      return { record: { ...record, error: detail, results: failed(c, "run failed"), ...(again ? { unfinished: true } : {}) } };
    }
    const runNote = subtype === "success" ? "completed" : `ended early: ${subtype} after ${record.numTurns ?? "?"} turns (limit ${opts.maxTurns})`;
    const input: GradeInput = { evalCase: { ...c, prompt: prep.prompt }, finalText: stream.finalText, calls, otherToolUses, runNote, cwd, timeoutMs: opts.gradeTimeoutMs, ...(opts.graderModel ? { model: opts.graderModel } : {}) };
    let results: AssertionResult[];
    try {
      results = await gradeWithRetries(skill, opts, input, (n) => (gradeRetries = n));
    } catch (err) {
      const ownFailure = run.timedOut || subtype !== "success" || stream.result["is_error"] === true;
      // A bug in this code is no grader failure, so it must not be saved as the skill's.
      const bug = err instanceof TypeError || err instanceof ReferenceError || err instanceof RangeError;
      if (!ownFailure || bug || err instanceof TreeChangedError) throw err;
      // The run itself failed, which is a result: without a grade it stands as a failure, so a
      // grader that fails cannot get it a second try. A plan limit still stops everything else.
      if (isUsageLimit(err)) opts.limiter?.stop(err);
      return { record: { ...record, error: `run ${runNote}, and it could not be graded`, results: failed(c, "run failed"), ...(gradeRetries ? { gradeRetries } : {}) } };
    }
    return { record: { ...record, status: "graded", results, ...(gradeRetries ? { gradeRetries } : {}) } };
  } catch (err) {
    // Not a result of this case: every further run would fail the same way, so the caller stops.
    if (stopsRelease(err)) throw err;
    const message = err instanceof Error ? err.message : String(err);
    return { record: { ...base, error: message, results: failed(c, `harness error: ${message}`), unfinished: true, ...(gradeRetries ? { gradeRetries } : {}) } };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The record with what its thrown-away tries cost added. */
function withSpent(record: EvalRecord, earlier: Spent[]): EvalRecord {
  if (earlier.length === 0) return record;
  const sum = (key: "costUsd" | "inputTokens" | "outputTokens"): number => earlier.reduce((n, s) => n + (s[key] ?? 0), record[key] ?? 0);
  const models = [...new Set([record, ...earlier].flatMap((s) => s.models ?? []))].sort();
  return { ...record, retries: earlier.length, costUsd: sum("costUsd"), inputTokens: sum("inputTokens"), outputTokens: sum("outputTokens"), ...(models.length ? { models } : {}) };
}

/**
 * Runs and grades one case. When the process or the API failed before the model gave a result
 * (transientFailure), or the run started without a server it needs, it runs the case again from the start, at most MAX_RETRIES times. A result
 * from the model is final, and so is a run that reached our timeout. Throws UsageLimitError.
 */
export async function runEval(skill: string, c: EvalCase, opts: Options, prep: Prepared): Promise<EvalRecord> {
  const started = Date.now();
  const earlier: Spent[] = [];
  for (;;) {
    const res = await attempt(skill, c, opts, prep, earlier.length === MAX_RETRIES);
    if ("record" in res) return { ...withSpent(res.record, earlier), durationMs: Date.now() - started };
    earlier.push(res.spent);
    await beforeRetry(opts, { skill, id: c.id, what: "run", retry: earlier.length, why: res.again });
  }
}

/** Tokens and models from a Claude Code result event (usage, modelUsage), when present. */
export function receiptOf(result: Record<string, unknown> | null): Pick<EvalRecord, "inputTokens" | "outputTokens" | "models"> {
  if (!result) return {};
  const usage = (result["usage"] ?? {}) as Record<string, unknown>;
  const n = (v: unknown): number => (typeof v === "number" ? v : 0);
  const input = n(usage["input_tokens"]) + n(usage["cache_read_input_tokens"]) + n(usage["cache_creation_input_tokens"]);
  const models = Object.keys((result["modelUsage"] ?? {}) as Record<string, unknown>).sort();
  return { inputTokens: input, outputTokens: n(usage["output_tokens"]), ...(models.length ? { models } : {}) };
}

export async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>, onDone: (r: R) => void): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
      onDone(out[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

function pluginCommit(pluginDir: string): string {
  try {
    return execFileSync("git", ["-C", pluginDir, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

function summarize(records: EvalRecord[], skills: string[]) {
  return skills.map((skill) => {
    const rs = records.filter((r) => r.skill === skill);
    const assertions = rs.flatMap((r) => r.results);
    const passed = assertions.filter((a) => a.pass).length;
    return { skill, evals: rs.length, errors: rs.filter((r) => r.status === "error").length, assertions: assertions.length, passed, passRate: assertions.length ? passed / assertions.length : 0 };
  });
}

function printRecord(r: EvalRecord): void {
  const head = `${r.results.every((a) => a.pass) && r.status === "graded" ? "PASS" : "FAIL"} ${r.skill} eval ${r.id} (${r.runSubtype ?? "error"}, ${r.numTurns ?? "?"} turns, ${(r.durationMs / 1000).toFixed(0)}s)`;
  const lines = [head, ...(r.error ? [`  error: ${r.error}`] : []), ...r.results.map((a) => `  ${a.pass ? "pass" : "FAIL"} ${a.assertion}${a.pass ? "" : ` -- ${a.reason}`}`)];
  process.stdout.write(`${lines.join("\n")}\n`);
}

/** Defaults for a programmatic run: this repo as the plugin, its fixture workspace, 4 at a time. */
export function defaultOptions(over: Partial<Options> = {}): Options {
  return {
    skills: [],
    pluginDir: REPO_ROOT,
    fixtureDir: join(REPO_ROOT, "fixtures", "workspace"),
    concurrency: 4,
    maxTurns: DEFAULT_MAX_TURNS,
    runTimeoutMs: 20 * 60_000,
    gradeTimeoutMs: 5 * 60_000,
    evalIds: null,
    hooks: false,
    synth: "cache",
    synthOnly: false,
    ...over,
  };
}

/**
 * Runs the given cases of one skill and returns one record per case, in case order. Writes no
 * results file. Sealed cases pass synth "off" so nothing about them is cached in the repo. A case
 * is prepared only once it has a slot, and `onRecord` is told of it before the slot is free. When one case reaches the plan's usage limit, no other case
 * starts, and this throws UsageLimitError once the cases already running have ended.
 */
export async function runCases(skill: string, cases: EvalCase[], opts: Options, onRecord?: (r: EvalRecord) => void | Promise<void>): Promise<EvalRecord[]> {
  const slots = opts.limiter ?? limiter(opts.concurrency);
  let fixtures: { base: Workspace; shipped: Record<string, unknown>[] } | undefined;
  const runOne = async (c: EvalCase): Promise<EvalRecord> => {
    try {
      await opts.before?.();
      fixtures ??= { base: loadFixtureWorkspace(opts.fixtureDir), shipped: loadShippedRubrics(opts.pluginDir) };
      const record = await runEval(skill, c, { ...opts, limiter: slots }, await prepare(skill, c, opts, fixtures.base, fixtures.shipped));
      await onRecord?.(record);
      return record;
    } catch (err) {
      if (stopsRelease(err)) slots.stop(err as Error);
      throw err;
    }
  };
  return allDone(cases.map((c) => slots.run(() => runOne(c))), stopsRelease);
}

async function main(): Promise<void> {
  const opts: Options = { ...parseOptions(process.argv.slice(2)), onRetry: (r) => void process.stdout.write(`${retryLine(r)}\n`) };
  const jobs = opts.skills.flatMap((skill) =>
    loadEvalCases(join(opts.pluginDir, "skills", skill))
      .filter((c) => !opts.evalIds || opts.evalIds.has(c.id))
      .map((c) => ({ skill, c })),
  );
  if (jobs.length === 0) usage("no evals selected");
  const base = loadFixtureWorkspace(opts.fixtureDir);
  const shipped = loadShippedRubrics(opts.pluginDir);
  if (opts.synthOnly) {
    // Fill fixtures/synth/ for the selected evals without running them.
    await pool(jobs, opts.concurrency, async (j) => ({ j, prep: await prepare(j.skill, j.c, { ...opts, synth: "auto" }, base, shipped) }), ({ j, prep }) =>
      process.stdout.write(`synth ${j.skill} eval ${j.c.id}: ${prep.synth ? "company context" : prep.overlay ? "overlay (no synth)" : "base fixture"}\n`),
    );
    process.exit(0);
  }
  mkdirSync(RESULTS_DIR, { recursive: true });
  const startedAt = new Date().toISOString();
  const file = join(RESULTS_DIR, `${startedAt.replace(/[:.]/g, "-")}-${process.pid}.json`);
  const meta = { startedAt, pluginDir: opts.pluginDir, pluginCommit: pluginCommit(opts.pluginDir), fixtureDir: opts.fixtureDir, model: opts.model ?? "default", graderModel: opts.graderModel ?? "default", maxTurns: opts.maxTurns };
  process.stdout.write(`Running ${jobs.length} evals across ${opts.skills.length} skills, ${opts.concurrency} at a time. Results: ${file}\n`);
  const done: EvalRecord[] = [];
  const save = (finishedAt?: string): void => writeFileSync(file, JSON.stringify({ ...meta, ...(finishedAt ? { finishedAt } : {}), summary: summarize(done, opts.skills), evals: done }, null, 2));
  const runOne = async (j: { skill: string; c: EvalCase }): Promise<EvalRecord> => {
    try {
      return await runEval(j.skill, j.c, opts, await prepare(j.skill, j.c, opts, base, shipped));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { skill: j.skill, id: j.c.id, prompt: j.c.prompt, status: "error", fixture: { overlay: false, synth: false, treg: false }, error: isUsageLimit(err) ? message : `fixture: ${message}`, durationMs: 0, finalText: "", quiverCalls: [], otherToolUses: [], results: j.c.assertions.map((a) => ({ assertion: a, pass: false, reason: `fixture error: ${message}` })) };
    }
  };
  await pool(jobs, opts.concurrency, runOne, (r) => {
    done.push(r);
    printRecord(r);
    save();
  });
  save(new Date().toISOString());
  const summary = summarize(done, opts.skills);
  process.stdout.write("\nSummary\n");
  for (const s of summary) process.stdout.write(`  ${s.passed === s.assertions && s.errors === 0 ? "PASS" : "FAIL"} ${s.skill}: ${s.passed}/${s.assertions} assertions (${(s.passRate * 100).toFixed(0)}%), ${s.evals} evals${s.errors ? `, ${s.errors} errored` : ""}\n`);
  const total = summary.reduce((a, s) => a + s.assertions, 0);
  const passed = summary.reduce((a, s) => a + s.passed, 0);
  process.stdout.write(`  total: ${passed}/${total} assertions across ${done.length} evals\nResults: ${file}\n`);
  process.exit(passed === total && done.every((r) => r.status === "graded") ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    process.stderr.write(`claude-code-eval: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
    process.exit(2);
  });
}

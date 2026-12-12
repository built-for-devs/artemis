// One interface over the two ways to run a skill's eval cases: the gateway (model keys) and
// Claude Code (the maintainer's Claude login). Release and eval both go through it.
import type { EvalRecord } from "../scripts/claude-code-eval/run.ts";
import type { ArtemisConfig } from "./config.ts";
import { addReceipts, emptyReceipt, evalSkill, loadEvalCases, type CaseResult, type EvalCase, type Receipt, type SkillEvalResult } from "./eval/index.ts";
import type { AdapterFactory } from "./gateway/index.ts";
import { loadSkill, type PluginPaths } from "./skills/loader.ts";
import { allDone, limiter } from "./util/limiter.ts";
import { stopsRelease } from "./errors.ts";

export const HARNESSES = ["gateway", "claude-code"] as const;
export type HarnessName = (typeof HARNESSES)[number];

/** Cases at once when no --concurrency is given. The gateway has always run one at a time. */
export const DEFAULT_CONCURRENCY: Record<HarnessName, number> = { gateway: 1, "claude-code": 4 };

/** One case of a run. */
export interface HarnessCase extends CaseResult {
  receipt?: Receipt;
  /** The Claude Code version that ran it. */
  claude?: string;
  /** Why there is no result to judge: the API or the process failed, not the skill. */
  unfinished?: string;
}

/** One run of a skill's cases: per-case results and what the run cost. */
export interface HarnessRun {
  cases: HarnessCase[];
  receipt: Receipt;
  /** The Claude Code versions that ran it, when the runs say. */
  claude?: string[];
}

/** How a release runs a pass: which cases, and what happens around each. */
export interface CaseHooks {
  /** The ids of the cases to run; the others have a result already. */
  only: ReadonlySet<number>;
  /** Called each time a case gets its slot, before it starts. When it throws, nothing else starts. */
  before: () => Promise<void>;
  /** Told of each case as it ends, before its slot is free. When it throws a stopsRelease error, nothing else starts. */
  done: (c: HarnessCase) => Promise<void>;
}

/** Runs one skill's cases once. `cases` undefined means the skill's own evals. */
export type Harness = (skill: string, cases?: EvalCase[], hooks?: CaseHooks) => Promise<HarnessRun>;

export interface GatewayHarnessOptions {
  config: ArtemisConfig;
  fixtureDir: string;
  plugin?: PluginPaths;
  adapterFactory?: AdapterFactory;
  maxTurns?: number;
  /** Cases at once, over every call of this harness. */
  concurrency?: number;
  /** Receives the full result of each run (for printing in `artemis eval`). */
  onResult?: (r: SkillEvalResult) => void;
}

/**
 * The errors a gateway run ends with that can be the skill's doing: its turn or time limit, or the
 * spend cap of its job. Every other one (the API, its keys, a grade that could not be read) is not.
 */
const SKILL_ERROR = /^(?:agent loop hit \d+ turns|job timeout reached|spend cap reached: job)/;

export function gatewayHarness(opts: GatewayHarnessOptions): Harness {
  // evalSkill runs its cases one after another, so one slot per call is one case at a time.
  const slots = limiter(opts.concurrency ?? DEFAULT_CONCURRENCY.gateway);
  const run = async (skill: string, cases?: EvalCase[]): Promise<HarnessRun> => {
    const res = await evalSkill(skill, {
      config: opts.config,
      fixtureDir: opts.fixtureDir,
      ...(opts.plugin ? { plugin: opts.plugin } : {}),
      ...(opts.adapterFactory ? { adapterFactory: opts.adapterFactory } : {}),
      ...(opts.maxTurns ? { maxTurns: opts.maxTurns } : {}),
      ...(cases ? { cases } : {}),
    });
    opts.onResult?.(res);
    return { cases: res.cases.map((c) => (c.error && !SKILL_ERROR.test(c.error) ? { ...c, unfinished: c.error } : c)), receipt: res.receipt };
  };
  return async (skill, cases, hooks) => {
    if (!hooks) return slots.run(() => run(skill, cases));
    const list = (cases ?? loadEvalCases((await loadSkill(skill, opts.plugin)).dir)).filter((c) => hooks.only.has(c.id));
    const one = async (c: EvalCase): Promise<HarnessRun> => {
      try {
        await hooks.before();
        const res = await run(skill, [c]);
        for (const r of res.cases) await hooks.done({ ...r, receipt: res.receipt });
        return res;
      } catch (err) {
        if (stopsRelease(err)) slots.stop(err as Error);
        throw err;
      }
    };
    const runs = await allDone(list.map((c) => slots.run(() => one(c))), stopsRelease);
    return { cases: runs.flatMap((r) => r.cases), receipt: runs.reduce((sum, r) => addReceipts(sum, r.receipt), emptyReceipt()) };
  };
}

export interface ClaudeCodeHarnessOptions {
  fixtureDir?: string;
  /** The catalog to evaluate (a folder with skills/ and .claude-plugin/); release passes the repo root. */
  pluginDir?: string;
  model?: string;
  graderModel?: string;
  maxTurns?: number;
  /** Cases at once, over every call of this harness: a release's skills and passes share these slots. */
  concurrency?: number;
  /** Prints each case as it finishes. Release turns this off for sealed cases. */
  print?: (line: string) => void;
  /** Prints a line for each retry. It names a sealed case by its number only, so a release keeps it on. */
  onRetry?: (line: string) => void;
}

/** Loaded on demand so the gateway path never imports the Claude Code harness. */
export function claudeCodeHarness(opts: ClaudeCodeHarnessOptions = {}): Harness {
  const concurrency = opts.concurrency ?? DEFAULT_CONCURRENCY["claude-code"];
  const slots = limiter(concurrency);
  return async (skill, cases, hooks) => {
    const cc = await import("../scripts/claude-code-eval/run.ts");
    const { retryLine } = await import("../scripts/claude-code-eval/retry.ts");
    const { SEALED_ID_BASE } = await import("./release/sealed.ts");
    const { join } = await import("node:path");
    const options = cc.defaultOptions({
      ...(opts.fixtureDir ? { fixtureDir: opts.fixtureDir } : {}),
      ...(opts.pluginDir ? { pluginDir: opts.pluginDir } : {}),
      ...(opts.model ? { model: opts.model } : {}),
      ...(opts.graderModel ? { graderModel: opts.graderModel } : {}),
      ...(opts.maxTurns ? { maxTurns: opts.maxTurns } : {}),
      concurrency,
      limiter: slots,
      ...(hooks ? { before: hooks.before } : {}),
      onRetry: (r) => opts.onRetry?.(cases ? retryLine(r, `sealed ${r.id - SEALED_ID_BASE}`) : retryLine(r)),
      // Sealed cases (passed in) never touch the synth cache; the skill's own evals use it read-only.
      synth: cases ? "off" : "cache",
    });
    const all = cases ?? loadEvalCases(join(options.pluginDir, "skills", skill));
    const list = hooks ? all.filter((c) => hooks.only.has(c.id)) : all;
    const asCase = (r: EvalRecord): HarnessCase => ({
      id: r.id, results: r.results, ...(r.error ? { error: r.error } : {}), ...(r.unfinished ? { unfinished: r.error ?? "no result" } : {}), ...(r.claudeVersion ? { claude: r.claudeVersion } : {}),
      receipt: { models: r.models ?? [], inputTokens: r.inputTokens ?? 0, outputTokens: r.outputTokens ?? 0, costUsd: r.costUsd ?? 0 },
    });
    const records = await cc.runCases(skill, list, options, async (r) => {
      await hooks?.done(asCase(r));
      if (!opts.print) return;
      const ok = r.status === "graded" && r.results.every((a) => a.pass);
      opts.print(`${ok ? "PASS" : "FAIL"} ${skill} eval ${r.id}${r.error ? ` error: ${r.error}` : ""}`);
      for (const a of r.results) opts.print(`    ${a.pass ? "pass" : "FAIL"} ${a.assertion}${a.pass ? "" : ` (${a.reason})`}`);
    });
    const receipt: Receipt = {
      models: [...new Set(records.flatMap((r) => r.models ?? []))].sort(),
      inputTokens: records.reduce((s, r) => s + (r.inputTokens ?? 0), 0),
      outputTokens: records.reduce((s, r) => s + (r.outputTokens ?? 0), 0),
      costUsd: records.reduce((s, r) => s + (r.costUsd ?? 0), 0),
    };
    const claude = [...new Set(records.flatMap((r) => r.claudeVersion ?? []))].sort();
    return {
      ...(claude.length ? { claude } : {}),
      cases: records.map(asCase),
      receipt,
    };
  };
}

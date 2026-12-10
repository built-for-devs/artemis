// What a release will run and roughly what it will cost, printed before any model call and by
// `artemis release --plan` (no model calls at all).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULTS } from "../config.ts";
import { PRICE_TABLE } from "../gateway/prices.ts";
import type { HarnessName } from "../harness.ts";
import type { ModelPair } from "./release-models-reader.ts";
import { isBootstrapBase, parseRelease, type AnyRelease } from "./schema.ts";

/**
 * Per case run, in USD, when no record holds a receipt yet: a gateway session with the production
 * default draft model (DEFAULTS.draft) plus grading. costPerRun scales it to the models a release runs.
 */
export const DEFAULT_COST_PER_RUN = { low: 0.05, high: 0.3 } as const;

/**
 * The share of a run's cost that grading takes, for scaling an estimate to other models. A run is
 * an agent session of many turns; grading is one short call. About a tenth is a generous guess,
 * so a cheaper judge never makes the estimate look smaller than it is.
 */
export const JUDGE_SHARE = 0.1;

/** How much `to` costs per token compared with `from`, by list price (input plus output per MTok); 1 when either is unknown. */
export function priceRatio(from: string, to: string): number {
  const [a, b] = [PRICE_TABLE[from], PRICE_TABLE[to]];
  if (!a || !b || from === to) return 1;
  return (b.inputPerMTok + b.outputPerMTok) / (a.inputPerMTok + a.outputPerMTok);
}

/** Scales a run's cost on `from` models to `to` models: the draft share by the draft price, the grading share by the judge price. */
export function modelCostRatio(from: ModelPair, to: ModelPair): number {
  return (1 - JUDGE_SHARE) * priceRatio(from.draft, to.draft) + JUDGE_SHARE * priceRatio(from.judge, to.judge);
}

/** How many recent receipts the estimate reads. */
const RECENT_RECEIPTS = 5;

export interface CostPerRun {
  low: number;
  high: number;
  /** Where the numbers came from, for the printed line. */
  source: string;
}

/**
 * Cost per case run from the newest records with a receipt, or the default when there is none.
 * With `models`, a receipt (or the default) from other models is scaled to `models` by price
 * (modelCostRatio). A record without configured_models counts as the production defaults.
 */
export function costPerRun(recordsDir: string, models?: ModelPair): CostPerRun {
  const defaults: ModelPair = { draft: DEFAULTS.draft, judge: DEFAULTS.judge };
  const seen: { at: string; perRun: number; ran: ModelPair }[] = [];
  if (existsSync(recordsDir)) {
    for (const file of readdirSync(recordsDir).filter((f) => /^[0-9a-f]{40}\.json$/.test(f))) {
      let r: AnyRelease;
      try {
        const raw: unknown = JSON.parse(readFileSync(join(recordsDir, file), "utf8"));
        if (isBootstrapBase(raw)) continue;
        r = parseRelease(raw);
      } catch {
        continue;
      }
      if (r.cost_usd <= 0) continue;
      const cases = Object.values(r.skills).reduce((n, s) => n + Object.keys(s.cases).length, 0) + Object.keys(r.sealed.cases).length;
      if (cases === 0) continue;
      seen.push({ at: r.created_at, perRun: r.cost_usd / (cases * r.k), ran: r.configured_models ?? defaults });
    }
  }
  const ratio = (ran: ModelPair): number => (models ? modelCostRatio(ran, models) : 1);
  const scaledFrom = (runs: ModelPair[]): string => {
    const from = [...new Set(runs.filter((m) => ratio(m) !== 1).map((m) => `draft ${m.draft} and judge ${m.judge}`))].sort();
    return from.length ? `, scaled by price from ${from.join("; ")}` : "";
  };
  const recent = seen.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, RECENT_RECEIPTS);
  if (recent.length === 0) {
    const f = ratio(defaults);
    return { low: DEFAULT_COST_PER_RUN.low * f, high: DEFAULT_COST_PER_RUN.high * f, source: `the default per-case estimate${scaledFrom([defaults])}; no release receipts yet` };
  }
  const perRun = recent.map((s) => s.perRun * ratio(s.ran));
  const low = Math.min(...perRun);
  const high = Math.max(...perRun);
  const label = `the last ${recent.length} release receipt${recent.length === 1 ? "" : "s"}${scaledFrom(recent.map((s) => s.ran))}`;
  return low === high ? { low: low * 0.8, high: high * 1.25, source: label } : { low, high, source: label };
}

export interface ReleasePlan {
  head: string;
  base: string | null;
  mode: "full" | "changed";
  /** How the base was compared: by eval fingerprint, or by the path rule. Absent without a base. */
  compared?: "fingerprint" | "paths";
  /** Why every skill runs (shared inputs changed); empty when --full alone chose it. */
  fullReasons: string[];
  /** Skills that run, and the cases each has. */
  cases: Record<string, number>;
  /** Why each skill runs, for a changed-only release. */
  why: Record<string, string[]>;
  /** Changed-only: the fixed sample that runs, the shared changes behind it, and the skills left untested. */
  sample: string[];
  shared: string[];
  carried: string[];
  never: string[];
  /** Rule 3: skills never run, because the upstream repo they are vendored from tests them. */
  upstream: string[];
  totalSkills: number;
  /** Sealed cases that run, split by reason; null when no sealed set is at hand. */
  sealed: { own: number; sample: number; total: number } | null;
  k: number;
  harness: HarnessName;
  /** True when the harness bills a Claude plan instead of per token. */
  planBilling: boolean;
  /** The draft and judge models the release runs. */
  models: ModelPair;
  cost: CostPerRun;
}

const usd = (n: number): string => `$${n.toFixed(2)}`;

export function planRuns(p: ReleasePlan): number {
  const cases = Object.values(p.cases).reduce((a, b) => a + b, 0);
  const sealed = p.sealed ? p.sealed.own + p.sealed.sample : 0;
  return (cases + sealed) * p.k;
}

/** Models, total, estimate and billing: the last lines of either plan. */
function costLines(p: ReleasePlan): string[] {
  const runs = planRuns(p);
  return [
    `Models: draft ${p.models.draft}, judge ${p.models.judge} (the release models in src/release/models.ts).`,
    `Total: ${runs} runs. Estimated cost: ${usd(runs * p.cost.low)} to ${usd(runs * p.cost.high)} (from ${p.cost.source}).`,
    p.planBilling
      ? `Harness: ${p.harness}. This bills your Claude plan, not per token; the estimate is what the gateway would charge. A large run can reach the plan's usage limits.`
      : `Harness: ${p.harness}. This bills your model provider per token.`,
  ];
}

/** What --runs-only will run, before any saved run is taken off. */
export function formatRunsOnlyPlan(p: ReleasePlan): string[] {
  const skills = Object.keys(p.cases);
  const what = p.sealed ? `the ${p.sealed.own} sealed cases` : `${skills.join(", ")} (${Object.values(p.cases).reduce((a, b) => a + b, 0)} eval cases)`;
  return [`Runs only at ${p.head.slice(0, 7)}: ${what} x k=${p.k}. No record is written; a later release with the same inputs reuses these runs.`, ...costLines(p)];
}

/** The plan as printed lines. */
export function formatPlan(p: ReleasePlan): string[] {
  const lines: string[] = [];
  const skills = Object.keys(p.cases);
  const cases = Object.values(p.cases).reduce((a, b) => a + b, 0);
  lines.push(`Release plan for ${p.head.slice(0, 7)}${p.base ? `, compared with base ${p.base.slice(0, 7)}` : ""}.`);
  if (p.compared === "fingerprint") lines.push("Compared by eval fingerprint: what each skill's evals send, what their tools return, and how runs are graded.");
  if (p.mode === "full") {
    lines.push(`Full release: every skill runs (${skills.length} skills)${p.upstream.length ? `, except the ${p.upstream.length} below` : ""}.`);
    if (p.fullReasons.length) {
      lines.push("A change reaches every skill, so a changed-only release is not enough:");
      for (const r of p.fullReasons) lines.push(`  - ${r}`);
    }
  } else {
    lines.push(`Changed-only release: ${skills.length} of ${p.totalSkills} skills.`);
    for (const s of skills.filter((n) => !p.sample.includes(n))) lines.push(`  ${s}: ${(p.why[s] ?? []).join("; ")}`);
    if (skills.length === 0) lines.push("  No skill changed. Only the sealed sample runs.");
    if (p.shared.length) {
      lines.push(`A shared piece changed, so the fixed sample in release-gate/gate.json runs too (${p.sample.length} more): ${p.sample.join(", ") || "none, they all changed"}.`);
      for (const r of p.shared) lines.push(`  - ${r}`);
    }
    if (p.carried.length) lines.push(`Not tested, although a shared piece they use changed: ${p.carried.length} skills. The record lists them as carried over.`);
    if (p.never.length) lines.push(`Never tested by any release: ${p.never.length} skills.`);
  }
  if (p.upstream.length) lines.push(`Not run, because the upstream repo they are vendored from tests them: ${p.upstream.length} skills. The record lists them as upstream_skills.`);
  lines.push(`Eval cases: ${cases} x k=${p.k} = ${cases * p.k} runs.`);
  if (p.sealed) {
    const n = p.sealed.own + p.sealed.sample;
    const detail = p.mode === "full" ? "all of them" : `${p.sealed.own} for the skills above, a sample of ${p.sealed.sample}`;
    lines.push(`Sealed cases: ${n} of ${p.sealed.total} (${detail}) x k=${p.k} = ${n * p.k} runs.`);
  } else {
    lines.push("Sealed cases: not counted here (no sealed set at hand).");
  }
  lines.push(...costLines(p));
  return lines;
}

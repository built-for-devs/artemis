// What a release will run and roughly what it will cost, printed before any model call and by
// `artemis release --plan` (no model calls at all).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULTS } from "../config.ts";
import { PRICE_TABLE } from "../gateway/prices.ts";
import type { HarnessName } from "../harness.ts";
import type { ModelPair } from "./models.ts";
import { isBootstrapBase, ReleaseRecordSchema } from "./schema.ts";

/**
 * Per case run, in USD, when no record holds a receipt yet: a gateway session with the production
 * default draft model (DEFAULTS.draft) plus grading. costPerRun scales it to the models a release runs.
 */
export const DEFAULT_COST_PER_RUN = { low: 0.05, high: 0.3 } as const;

/**
 * How much `to` costs per token compared with `from`, by list price (input plus output per MTok).
 * The draft model does most of a run's work, so the estimate scales by it alone. 1 when either
 * price is unknown.
 */
export function draftPriceRatio(from: string, to: string): number {
  const [a, b] = [PRICE_TABLE[from], PRICE_TABLE[to]];
  if (!a || !b || from === to) return 1;
  return (b.inputPerMTok + b.outputPerMTok) / (a.inputPerMTok + a.outputPerMTok);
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
 * With `models`, a receipt (or the default) from another draft model is scaled to `models.draft`
 * by price. A record without configured_models counts as the production default draft model.
 */
export function costPerRun(recordsDir: string, models?: ModelPair): CostPerRun {
  const seen: { at: string; perRun: number; draft: string }[] = [];
  if (existsSync(recordsDir)) {
    for (const file of readdirSync(recordsDir).filter((f) => /^[0-9a-f]{40}\.json$/.test(f))) {
      let raw: unknown;
      try {
        raw = JSON.parse(readFileSync(join(recordsDir, file), "utf8"));
      } catch {
        continue;
      }
      if (isBootstrapBase(raw)) continue;
      const parsed = ReleaseRecordSchema.safeParse(raw);
      if (!parsed.success || parsed.data.cost_usd <= 0) continue;
      const r = parsed.data;
      const cases = Object.values(r.skills).reduce((n, s) => n + Object.keys(s.cases).length, 0) + Object.keys(r.sealed.cases).length;
      if (cases === 0) continue;
      seen.push({ at: r.created_at, perRun: r.cost_usd / (cases * r.k), draft: r.configured_models?.draft ?? DEFAULTS.draft });
    }
  }
  const ratio = (draft: string): number => (models ? draftPriceRatio(draft, models.draft) : 1);
  const scaledFrom = (drafts: string[]): string => {
    const from = [...new Set(drafts.filter((d) => ratio(d) !== 1))].sort();
    return from.length && models ? `, scaled from ${from.join(", ")} to ${models.draft} by price` : "";
  };
  const recent = seen.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, RECENT_RECEIPTS);
  if (recent.length === 0) {
    const f = ratio(DEFAULTS.draft);
    return { low: DEFAULT_COST_PER_RUN.low * f, high: DEFAULT_COST_PER_RUN.high * f, source: `the default per-case estimate${scaledFrom([DEFAULTS.draft])}; no release receipts yet` };
  }
  const perRun = recent.map((s) => s.perRun * ratio(s.draft));
  const low = Math.min(...perRun);
  const high = Math.max(...perRun);
  const label = `the last ${recent.length} release receipt${recent.length === 1 ? "" : "s"}${scaledFrom(recent.map((s) => s.draft))}`;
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

/** The plan as printed lines. */
export function formatPlan(p: ReleasePlan): string[] {
  const lines: string[] = [];
  const skills = Object.keys(p.cases);
  const cases = Object.values(p.cases).reduce((a, b) => a + b, 0);
  lines.push(`Release plan for ${p.head.slice(0, 7)}${p.base ? `, compared with base ${p.base.slice(0, 7)}` : ""}.`);
  if (p.compared === "fingerprint") lines.push("Compared by eval fingerprint: what each skill's evals send, what their tools return, and how runs are graded.");
  if (p.mode === "full") {
    lines.push(`Full release: every skill runs (${skills.length} skills).`);
    if (p.fullReasons.length) {
      lines.push("A change reaches every skill, so a changed-only release is not enough:");
      for (const r of p.fullReasons) lines.push(`  - ${r}`);
    }
  } else {
    lines.push(`Changed-only release: ${skills.length} of ${p.totalSkills} skills.`);
    for (const s of skills) lines.push(`  ${s}: ${(p.why[s] ?? []).join("; ")}`);
    if (skills.length === 0) lines.push("  No skill changed. Only the sealed sample runs.");
  }
  lines.push(`Eval cases: ${cases} x k=${p.k} = ${cases * p.k} runs.`);
  if (p.sealed) {
    const n = p.sealed.own + p.sealed.sample;
    const detail = p.mode === "full" ? "all of them" : `${p.sealed.own} for the changed skills, a sample of ${p.sealed.sample}`;
    lines.push(`Sealed cases: ${n} of ${p.sealed.total} (${detail}) x k=${p.k} = ${n * p.k} runs.`);
  } else {
    lines.push("Sealed cases: not counted here (no sealed set at hand).");
  }
  lines.push(`Models: draft ${p.models.draft}, judge ${p.models.judge} (the release models in src/release/models.ts).`);
  const runs = planRuns(p);
  lines.push(`Total: ${runs} runs. Estimated cost: ${usd(runs * p.cost.low)} to ${usd(runs * p.cost.high)} (from ${p.cost.source}).`);
  if (p.planBilling) {
    lines.push(`Harness: ${p.harness}. This bills your Claude plan, not per token; the estimate is what the gateway would charge. A large run can reach the plan's usage limits.`);
  } else {
    lines.push(`Harness: ${p.harness}. This bills your model provider per token.`);
  }
  return lines;
}

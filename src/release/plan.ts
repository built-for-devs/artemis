// What a release will run and roughly what it will cost, printed before any model call and by
// `artemis release --plan` (no model calls at all).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { HarnessName } from "../harness.ts";
import { isBootstrapBase, ReleaseRecordSchema } from "./schema.ts";

/** Per case run, in USD, when no record holds a receipt yet: a gateway session with the default draft model plus grading. */
export const DEFAULT_COST_PER_RUN = { low: 0.05, high: 0.3 } as const;

/** How many recent receipts the estimate reads. */
const RECENT_RECEIPTS = 5;

export interface CostPerRun {
  low: number;
  high: number;
  /** Where the numbers came from, for the printed line. */
  source: string;
}

/** Cost per case run from the newest records with a receipt, or the default when there is none. */
export function costPerRun(recordsDir: string): CostPerRun {
  const seen: { at: string; perRun: number }[] = [];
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
      seen.push({ at: r.created_at, perRun: r.cost_usd / (cases * r.k) });
    }
  }
  const recent = seen.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, RECENT_RECEIPTS).map((s) => s.perRun);
  if (recent.length === 0) return { ...DEFAULT_COST_PER_RUN, source: "the default per-case estimate; no release receipts yet" };
  const low = Math.min(...recent);
  const high = Math.max(...recent);
  const label = `the last ${recent.length} release receipt${recent.length === 1 ? "" : "s"}`;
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
  const runs = planRuns(p);
  lines.push(`Total: ${runs} runs. Estimated cost: ${usd(runs * p.cost.low)} to ${usd(runs * p.cost.high)} (from ${p.cost.source}).`);
  if (p.planBilling) {
    lines.push(`Harness: ${p.harness}. This bills your Claude plan, not per token; the estimate is what the gateway would charge. A large run can reach the plan's usage limits.`);
  } else {
    lines.push(`Harness: ${p.harness}. This bills your model provider per token.`);
  }
  return lines;
}

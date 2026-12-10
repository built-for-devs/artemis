// Turns the release flags into what will run: full or changed-only, which skills, which sealed
// cases, and the plan with its cost estimate. No model calls; `artemis release --plan` stops here.
import { ConfigError } from "../errors.ts";
import type { HarnessName } from "../harness.ts";
import type { Fingerprinter, ProbeId } from "./fingerprint.ts";
import type { Git } from "./git.ts";
import type { ModelPair } from "./release-models-reader.ts";
import { isApprovedBase } from "./record.ts";
import { costPerRun, type ReleasePlan } from "./plan.ts";
import { findBase, selectAffected, upstreamOf } from "./scope.ts";
import { GATE_FILE, gateAt } from "./gate.ts";
import type { ChangedScope } from "./run.ts";
import { selectSealed, type SealedCase } from "./sealed.ts";
import { baseFacts, selectRuleTwo, type RuleTwoSelection } from "./select.ts";
import { caseIds, usableBaseProblems } from "./verify.ts";

export interface PrepareInput {
  git: Git;
  recordsDir: string;
  /** Every skill in the catalog at HEAD. */
  every: string[];
  /** --base: the approved commit to compare with; default the newest approved ancestor. */
  base?: string;
  /** --full: run every skill even when a changed-only release would do. */
  full?: boolean;
  /** --skills: a narrowed local look; such a record cannot be approved. */
  only?: string[];
  /** The sealed set, or null when none is at hand (allowed only for --plan). */
  sealed: SealedCase[] | null;
  sample: number;
  k: number;
  harness: HarnessName;
  planBilling: boolean;
  /** The draft and judge models the release runs; the estimate is priced for them. */
  models: ModelPair;
  /** --plan: print and stop; a missing base is reported instead of refused. */
  planOnly?: boolean;
  /** Fingerprints a commit's skills; without it the path rule decides. */
  fingerprinter?: Fingerprinter;
}

export interface Prepared {
  plan: ReleasePlan;
  scope: "all" | "changed" | string[];
  skills: string[];
  base?: string;
  changedScope?: ChangedScope;
  /** Sealed case numbers to run; undefined runs them all. */
  sealedRun?: number[];
  /** Set when no approved base exists, or when the path rule replaced the fingerprints. */
  note?: string;
  /** HEAD's eval fingerprints, when taken, and the probe that took them. */
  fingerprints?: Record<string, string>;
  probe?: ProbeId;
}

const NO_BASE = 'No approved base to compare with. Accept a first base with `artemis approve-base <sha> --by "<name>" --reason "<why>"`, or run a full release with --full.';

function resolveBase(input: PrepareInput, head: string): string | null {
  if (!input.base) return findBase(input.recordsDir, input.git, head);
  const sha = input.git.resolve(input.base);
  if (!sha) throw new ConfigError(`--base ${input.base} is not a commit in this clone`);
  if (!isApprovedBase(input.recordsDir, sha)) throw new ConfigError(`--base ${sha} has no approved release record or bootstrap base in releases/`);
  const chain = usableBaseProblems(input.recordsDir, sha, input.git);
  if (chain.length) throw new ConfigError(`--base ${sha} cannot serve as a base: ${chain.join("; ")}`);
  return sha;
}

export function prepareRelease(input: PrepareInput): Prepared {
  const head = input.git.head();
  if (!gateAt(input.git, head)) throw new ConfigError(`this commit has no ${GATE_FILE}, so there is no rule to release it under`);
  const base = input.only ? null : resolveBase(input, head);
  // Rule 3: skills vendored from a repo that tests them never run, in any mode. A changed-only
  // release works its list out with the base (selectRuleTwo); a full one from HEAD alone.
  const fullUpstream = new Set(upstreamOf(input.git, head));
  const shipped = input.every.filter((n) => !fullUpstream.has(n));
  let note: string | undefined;
  let mode: "full" | "changed" = "full";
  let fullReasons: string[] = [];
  let two: RuleTwoSelection | undefined;
  let skills = input.only ?? shipped;
  let fingerprints: Record<string, string> | undefined;
  let probe: ProbeId | undefined;
  let compared: ReleasePlan["compared"];
  if (!input.only && !input.full) {
    if (!base) {
      if (!input.planOnly) throw new ConfigError(NO_BASE);
      note = NO_BASE;
    } else {
      const sel = selectAffected(input.git, base, head, input.fingerprinter);
      const picked = selectRuleTwo(input.git, sel, baseFacts(input.recordsDir, base));
      fullReasons = picked.full;
      note = sel.note;
      compared = sel.method;
      fingerprints = sel.fingerprints;
      probe = sel.probe;
      if (picked.full.length === 0) {
        mode = "changed";
        two = picked;
        skills = [...picked.changed, ...picked.sample].sort();
      }
    }
  }
  // A full release records HEAD's fingerprints too, so a later release can compare with it.
  if (!input.only && !fingerprints && input.fingerprinter) {
    const prints = input.fingerprinter(head);
    if (prints.ok) [fingerprints, probe] = [prints.skills, prints.probe];
  }
  const upstream = two?.upstream ?? [...fullUpstream].sort();
  const skip = new Set(upstream);
  const cases = Object.fromEntries(skills.map((s) => [s, caseIds(input.git, head, s)?.length ?? 0]));
  let sealedRun: number[] | undefined;
  let sealed: ReleasePlan["sealed"] = null;
  if (input.sealed) {
    const held = [...new Set(input.sealed.filter((c) => skip.has(c.skill)).map((c) => c.skill))];
    if (held.length && !input.planOnly) throw new ConfigError(`the sealed set holds cases for ${held.join(", ")}, vendored from a repo that tests ${held.length === 1 ? "it" : "them"} (upstream_tested in ${GATE_FILE}); move those cases out of the set`);
    // --plan counts only the cases a release could run; the release itself refuses the set above.
    const usable = input.sealed.filter((c) => !skip.has(c.skill));
    if (mode === "changed") {
      sealedRun = selectSealed(usable, skills, input.sample, head);
      const mine = new Set(skills);
      const own = usable.filter((c) => mine.has(c.skill)).length;
      sealed = { own, sample: sealedRun.length - own, total: usable.length };
    } else {
      sealed = { own: usable.length, sample: 0, total: usable.length };
    }
  }
  const plan: ReleasePlan = {
    head,
    base,
    mode,
    fullReasons,
    ...(compared ? { compared } : {}),
    cases,
    why: two?.why ?? {},
    sample: two?.sample ?? [],
    shared: two?.shared ?? [],
    carried: two?.carried ?? [],
    never: two?.never ?? [],
    upstream,
    totalSkills: input.every.length,
    sealed,
    k: input.k,
    harness: input.harness,
    planBilling: input.planBilling,
    models: input.models,
    cost: costPerRun(input.recordsDir, input.models),
  };
  const scope = input.only ? input.only : mode === "changed" ? "changed" : "all";
  return { plan, scope, skills, ...(two && base ? { base, changedScope: { changed_skills: two.changed, sample_skills: two.sample, shared_changes: two.shared, carried_over: two.carried, never_tested: two.never } } : {}), ...(sealedRun ? { sealedRun } : {}), ...(note ? { note } : {}), ...(fingerprints ? { fingerprints } : {}), ...(probe ? { probe } : {}) };
}

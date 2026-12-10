// The release record's shape, shared by the CLI and scripts/check.mjs. Two kinds of record live in
// releases/: a release record (the eval results for one commit) and a bootstrap base (a commit a
// person accepted without results, used only as the first base of a changed-only release).
import { z } from "zod";

export const SHA = /^[0-9a-f]{40}$/;

/** The approval names the sha it approves, so a record copied under another sha approves nothing. */
export const ApprovalSchema = z.object({ sha: z.string().regex(SHA), by: z.string().min(1), at: z.string().min(1) });

/** Tree object ids of the evaluated folders at the checked commit. */
export const TreesSchema = z.object({ skills: z.string().regex(SHA), adapters: z.string().regex(SHA), fixtures: z.string().regex(SHA) });

/** Tree object id of every folder under skills/ at the commit (skill name to tree id). */
export const SkillTreesSchema = z.record(z.string(), z.string().regex(SHA));

/** Eval fingerprint of every skill at the commit (skill name to sha256). */
export const FingerprintsSchema = z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/));

/** The probe that took a record's fingerprints: its version, the sha256 of its files, and the commit they came from. */
export const ProbeSchema = z.object({ version: z.number().int().positive(), sha256: z.string().regex(/^[0-9a-f]{64}$/), commit: z.string().regex(SHA) });

/**
 * The oldest probe whose fingerprints a record may carry. Raise it (to PROBE_VERSION in
 * src/release/probe/run.ts) when an older probe missed something that matters.
 */
export const MIN_PROBE_VERSION = 3;

/** The draft and judge models a release was configured to run. */
export const ConfiguredModelsSchema = z.object({ draft: z.string().min(1), judge: z.string().min(1) });

/** The fewest runs per case a release accepts. */
export const MIN_K = 3;

export const SealedResultSchema = z.object({
  /** Cases in the whole sealed set, run or not. */
  count: z.number().int().nonnegative(),
  /** Sealed case number to runs passed. Numbers and counts only, never case content. */
  cases: z.record(z.string(), z.number().int().nonnegative()),
  passed: z.boolean(),
  /** sha256 of the sealed manifest (sealedManifest), so verify can tell the same set from another. Never the content. */
  manifest_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** Changed-only releases: the case numbers that ran (the changed skills' cases plus a fixed sample). */
  run: z.array(z.number().int().positive()).optional(),
  /** Changed-only releases: the size of the sample drawn from the other cases. */
  sample: z.number().int().nonnegative().optional(),
});

export const ReleaseRecordSchema = z.object({
  /** Absent on release records; "bootstrap-base" records use BootstrapBaseSchema. */
  kind: z.literal("release").optional(),
  sha: z.string().regex(SHA, "sha must be a full 40-character commit id"),
  created_at: z.string(),
  k: z.number().int().positive(),
  harness: z.enum(["gateway", "claude-code"]),
  /**
   * "all" for a full release; "changed" for a changed-only release (the skills affected since
   * `base`); a list when --skills narrowed it (such a record cannot be approved).
   */
  scope: z.union([z.literal("all"), z.literal("changed"), z.array(z.string())]),
  /** The approved commit a changed-only release was compared with. */
  base: z.string().regex(SHA).optional(),
  /** The skills a changed-only release ran: every skill affected between `base` and `sha`. */
  changed_skills: z.array(z.string()).optional(),
  trees: TreesSchema,
  /** Per-skill tree ids at `sha`. Required on a changed-only release. */
  skill_trees: SkillTreesSchema.optional(),
  /** Per-skill eval fingerprints at `sha` (src/release/probe/), when they could be taken. */
  fingerprints: FingerprintsSchema.optional(),
  /** The probe that took `fingerprints`. */
  probe: ProbeSchema.optional(),
  /** The draft and judge models the release ran with; approve and verify require the defaults at `sha`. */
  configured_models: ConfiguredModelsSchema.optional(),
  models: z.array(z.string()),
  tokens: z.object({ input: z.number().int().nonnegative(), output: z.number().int().nonnegative() }),
  cost_usd: z.number().nonnegative(),
  /** Per skill: case id to runs passed (out of k), and whether every case passed every run. */
  skills: z.record(z.string(), z.object({ passed: z.boolean(), cases: z.record(z.string(), z.number().int().nonnegative()) })),
  sealed: SealedResultSchema,
  passed: z.boolean(),
  approval: ApprovalSchema.nullable().default(null),
});
export type ReleaseRecord = z.output<typeof ReleaseRecordSchema>;
export type ReleaseRecordInput = z.input<typeof ReleaseRecordSchema>;

const position = z.number().int().positive();

/**
 * A release record under rule 2 or 3 (src/release/judge.ts, src/release/gate.ts). It holds every run, so pass and fail can
 * be worked out again, and says which skills ran, which did not, and why. Strict: an unknown
 * field is an error.
 */
export const RuleTwoRecordSchema = z.strictObject({
  kind: z.literal("release").optional(),
  /** 2, or 3: rule 2 plus `upstream_skills`. */
  rule: z.union([z.literal(2), z.literal(3)]),
  sha: z.string().regex(SHA, "sha must be a full 40-character commit id"),
  created_at: z.string(),
  k: z.literal(3),
  harness: z.enum(["gateway", "claude-code"]),
  scope: z.union([z.literal("all"), z.literal("changed"), z.array(z.string())]),
  base: z.string().regex(SHA).optional(),
  /** Changed-only: the skills that ran because something of their own changed. */
  changed_skills: z.array(z.string()).optional(),
  /** Changed-only: the skills that ran as the fixed sample, because a shared piece changed. */
  sample_skills: z.array(z.string()).optional(),
  /** Changed-only: the shared changes that made the sample run. */
  shared_changes: z.array(z.string()).optional(),
  /** Skills that did not run although a shared piece they use changed, in this release or an earlier one since they last ran. */
  carried_over: z.array(z.string()),
  /** Skills no release has ever run: they came with the bootstrap base. */
  never_tested: z.array(z.string()),
  /** Rule 3 only: skills not run because the upstream repo they are vendored from tests them. */
  upstream_skills: z.array(z.string()).optional(),
  trees: TreesSchema,
  skill_trees: SkillTreesSchema,
  fingerprints: FingerprintsSchema.optional(),
  probe: ProbeSchema.optional(),
  configured_models: ConfiguredModelsSchema,
  models: z.array(z.string()),
  tokens: z.strictObject({ input: z.number().int().nonnegative(), output: z.number().int().nonnegative() }),
  cost_usd: z.number().nonnegative(),
  skills: z.record(z.string(), z.strictObject({
    passed: z.boolean(),
    cases: z.record(z.string().regex(/^\d+$/), z.strictObject({
      passed: z.boolean(),
      /** Positions (from 1) of the case's safety checks. */
      safety: z.array(position),
      /** One string per run: "+" or "-" per check in order, or "error" when the run has no full grade. */
      runs: z.array(z.string().regex(/^(error|[+-]+)$/)),
    })),
  })),
  sealed: z.strictObject({
    count: z.number().int().nonnegative(),
    manifest_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    passed: z.boolean(),
    /** Changed-only: the case numbers that ran, and the size of the sample of other cases. */
    run: z.array(position).optional(),
    sample: z.number().int().nonnegative().optional(),
    cases: z.record(z.string().regex(/^\d+$/), z.strictObject({ passed: z.boolean(), safety: z.enum(["all", "marked", "none"]), runs: z.array(z.enum(["pass", "fail", "unsafe", "error"])) })),
  }),
  passed: z.boolean(),
  approval: ApprovalSchema.nullable().default(null),
});
export type RuleTwoRecord = z.output<typeof RuleTwoRecordSchema>;
export type RuleTwoRecordInput = z.input<typeof RuleTwoRecordSchema>;

/** The rule a raw record claims. A record without `rule` was made under rule 1: every run of every case passes. */
export function ruleOf(raw: unknown): unknown {
  return typeof raw === "object" && raw !== null && "rule" in raw ? (raw as { rule: unknown }).rule : 1;
}

/**
 * A commit a person accepted as the first base without eval results (`artemis approve-base`).
 * It never ships on its own; `artemis verify` accepts it only as the base of a changed-only release.
 */
export const BootstrapBaseSchema = z.object({
  kind: z.literal("bootstrap-base"),
  sha: z.string().regex(SHA, "sha must be a full 40-character commit id"),
  created_at: z.string(),
  trees: TreesSchema,
  skill_trees: SkillTreesSchema,
  /** Per-skill eval fingerprints at `sha`, when they could be taken. */
  fingerprints: FingerprintsSchema.optional(),
  /** The probe that took `fingerprints`. */
  probe: ProbeSchema.optional(),
  /** Why this commit is accepted without results. */
  reason: z.string().min(1),
  /** Who accepted it, and when. */
  approval: ApprovalSchema,
});
export type BootstrapBase = z.output<typeof BootstrapBaseSchema>;

export type AnyRelease = ReleaseRecord | RuleTwoRecord;
export type AnyRecord = AnyRelease | BootstrapBase;

export function isBootstrapBase(raw: unknown): boolean {
  return typeof raw === "object" && raw !== null && (raw as { kind?: unknown }).kind === "bootstrap-base";
}

/** Parses a release record under the rule it names. A rule this code does not know fails. */
export function parseRelease(raw: unknown): AnyRelease {
  return ruleOf(raw) === 1 ? ReleaseRecordSchema.parse(raw) : RuleTwoRecordSchema.parse(raw);
}

/** Parses either kind of record. */
export function parseAnyRecord(raw: unknown): AnyRecord {
  return isBootstrapBase(raw) ? BootstrapBaseSchema.parse(raw) : parseRelease(raw);
}

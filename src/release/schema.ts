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

export type AnyRecord = ReleaseRecord | BootstrapBase;

export function isBootstrapBase(raw: unknown): boolean {
  return typeof raw === "object" && raw !== null && (raw as { kind?: unknown }).kind === "bootstrap-base";
}

/** Parses either kind of record. */
export function parseAnyRecord(raw: unknown): AnyRecord {
  return isBootstrapBase(raw) ? BootstrapBaseSchema.parse(raw) : ReleaseRecordSchema.parse(raw);
}

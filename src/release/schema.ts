// The release record's shape, shared by the CLI and scripts/check.mjs.
import { z } from "zod";

export const SHA = /^[0-9a-f]{40}$/;

/** The approval names the sha it approves, so a record copied under another sha approves nothing. */
export const ApprovalSchema = z.object({ sha: z.string().regex(SHA), by: z.string().min(1), at: z.string().min(1) });

/** Tree object ids of the evaluated folders at the checked commit. */
export const TreesSchema = z.object({ skills: z.string().regex(SHA), adapters: z.string().regex(SHA), fixtures: z.string().regex(SHA) });

/** The fewest runs per case a release accepts. */
export const MIN_K = 3;

export const ReleaseRecordSchema = z.object({
  sha: z.string().regex(SHA, "sha must be a full 40-character commit id"),
  created_at: z.string(),
  k: z.number().int().positive(),
  harness: z.enum(["gateway", "claude-code"]),
  /** "all" for a full release; a list when --skills narrowed it (such a record cannot be approved). */
  scope: z.union([z.literal("all"), z.array(z.string())]),
  trees: TreesSchema,
  models: z.array(z.string()),
  tokens: z.object({ input: z.number().int().nonnegative(), output: z.number().int().nonnegative() }),
  cost_usd: z.number().nonnegative(),
  /** Per skill: case id to runs passed (out of k), and whether every case passed every run. */
  skills: z.record(z.string(), z.object({ passed: z.boolean(), cases: z.record(z.string(), z.number().int().nonnegative()) })),
  /** Sealed case number to runs passed. Numbers and counts only, never case content. */
  sealed: z.object({
    count: z.number().int().nonnegative(),
    cases: z.record(z.string(), z.number().int().nonnegative()),
    passed: z.boolean(),
    /** sha256 of the sealed manifest (sealedManifest), so verify can tell the same set from another. Never the content. */
    manifest_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  }),
  passed: z.boolean(),
  approval: ApprovalSchema.nullable().default(null),
});
export type ReleaseRecord = z.output<typeof ReleaseRecordSchema>;
export type ReleaseRecordInput = z.input<typeof ReleaseRecordSchema>;


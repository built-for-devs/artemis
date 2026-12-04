// Eval configuration: model provider, tier models, keys and spend caps. Read from the
// environment, optionally overridden by an artemis.config.ts default export. Nothing secret is
// committed; keys come only from the environment or a git-ignored artemis.config.ts.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { ConfigError } from "./errors.ts";

export const PROVIDERS = ["anthropic", "openai", "google", "openrouter"] as const;
export const ProviderSchema = z.enum(PROVIDERS);
export type Provider = z.infer<typeof ProviderSchema>;

const PriceSchema = z.object({
  inputPerMTok: z.number().nonnegative(),
  outputPerMTok: z.number().nonnegative(),
});

/** Defaults when neither the environment nor artemis.config.ts sets a value. */
export const DEFAULTS = {
  provider: "anthropic",
  draft: "claude-sonnet-5-5",
  judge: "claude-haiku-5-5",
  perJobUsd: 2,
  perDayUsd: 20,
} as const;

const ModelsSchema = z
  .object({
    provider: ProviderSchema.default(DEFAULTS.provider),
    draft: z.string().min(1).default(DEFAULTS.draft),
    judge: z.string().min(1).default(DEFAULTS.judge),
    keys: z
      .object({
        anthropic: z.string().min(1).optional(),
        openai: z.string().min(1).optional(),
        google: z.string().min(1).optional(),
        openrouter: z.string().min(1).optional(),
      })
      .prefault({}),
    prices: z.record(z.string(), PriceSchema).default({}),
    spend: z
      .object({
        perJobUsd: z.number().positive().default(DEFAULTS.perJobUsd),
        perDayUsd: z.number().positive().default(DEFAULTS.perDayUsd),
      })
      .prefault({}),
  })
  .refine((m) => Boolean(m.keys[m.provider]), {
    message: "no key for the provider: set ANTHROPIC_API_KEY, OPENAI_API_KEY, GOOGLE_API_KEY or OPENROUTER_API_KEY to match ARTEMIS_PROVIDER",
    path: ["keys"],
  })
  .refine((m) => m.spend.perJobUsd <= m.spend.perDayUsd, {
    message: "the per-skill spend cap must not exceed the per-day cap",
    path: ["spend"],
  });

export const ConfigSchema = z.object({
  models: ModelsSchema,
});

export type ArtemisConfig = z.output<typeof ConfigSchema>;
export type ArtemisConfigInput = z.input<typeof ConfigSchema>;

/** Identity helper that gives artemis.config.ts its types. */
export function defineConfig(config: ArtemisConfigInput): ArtemisConfigInput {
  return config;
}

export function parseConfig(raw: unknown): ArtemisConfig {
  const result = ConfigSchema.safeParse(raw);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `- ${i.path.join(".") || "(root)"}: ${i.message}`);
  throw new ConfigError(`artemis config is invalid:\n${lines.join("\n")}`);
}

type Env = Record<string, string | undefined>;

const set = (v: string | undefined): string | undefined => (v === undefined || v === "" ? undefined : v);

function num(env: Env, name: string): number | undefined {
  const v = set(env[name]);
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new ConfigError(`${name} must be a positive number, got "${v}"`);
  return n;
}

/** The config the environment describes, before any artemis.config.ts override. */
export function configFromEnv(env: Env = process.env): Record<string, unknown> {
  const keys = Object.fromEntries(
    (
      [
        ["anthropic", "ANTHROPIC_API_KEY"],
        ["openai", "OPENAI_API_KEY"],
        ["google", "GOOGLE_API_KEY"],
        ["openrouter", "OPENROUTER_API_KEY"],
      ] as const
    ).flatMap(([p, name]) => (set(env[name]) ? [[p, env[name]]] : [])),
  );
  const perJob = num(env, "ARTEMIS_SPEND_PER_SKILL_USD");
  const perDay = num(env, "ARTEMIS_SPEND_PER_DAY_USD");
  return {
    models: {
      ...(set(env["ARTEMIS_PROVIDER"]) ? { provider: env["ARTEMIS_PROVIDER"] } : {}),
      ...(set(env["ARTEMIS_MODEL_DRAFT"]) ? { draft: env["ARTEMIS_MODEL_DRAFT"] } : {}),
      ...(set(env["ARTEMIS_MODEL_JUDGE"]) ? { judge: env["ARTEMIS_MODEL_JUDGE"] } : {}),
      keys,
      spend: { ...(perJob ? { perJobUsd: perJob } : {}), ...(perDay ? { perDayUsd: perDay } : {}) },
    },
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Deep merge for plain objects: values in `over` win. */
export function merge(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObject(v) && isObject(out[k]) ? merge(out[k] as Record<string, unknown>, v) : v;
  return out;
}

/** The environment config with artemis.config.ts (or the file named) merged over it, not yet checked. */
async function loadRawConfig(explicit: string | undefined, env: Env): Promise<Record<string, unknown>> {
  const base = configFromEnv(env);
  const file = explicit ? resolve(explicit) : resolve(process.cwd(), "artemis.config.ts");
  if (explicit && !existsSync(file)) throw new ConfigError(`config file ${file} not found`);
  if (!existsSync(file)) return base;
  const mod = (await import(pathToFileURL(file).href)) as { default?: unknown };
  if (!isObject(mod.default)) throw new ConfigError(`${file} has no default export`);
  return merge(base, mod.default);
}

/** Loads the environment config, with artemis.config.ts (or the file named) merged over it when present. */
export async function loadConfig(explicit?: string, env: Env = process.env): Promise<ArtemisConfig> {
  return parseConfig(await loadRawConfig(explicit, env));
}

const TierModelsSchema = z.object({
  draft: z.string().min(1).default(DEFAULTS.draft),
  judge: z.string().min(1).default(DEFAULTS.judge),
});

/**
 * The draft and judge models of the merged config, without needing a model key: a Claude Code
 * run uses its own sign-in, but the same models the gateway would.
 */
export async function loadConfiguredModels(explicit?: string, env: Env = process.env): Promise<{ draft: string; judge: string }> {
  const raw = await loadRawConfig(explicit, env);
  const models = isObject(raw["models"]) ? raw["models"] : {};
  const parsed = TierModelsSchema.safeParse({ draft: models["draft"], judge: models["judge"] });
  if (!parsed.success) throw new ConfigError(`artemis config is invalid: models.draft and models.judge must be model ids`);
  return parsed.data;
}

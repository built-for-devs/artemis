// The only module that imports provider SDKs. complete() picks the model for a tier,
// enforces the per-skill and per-day spend caps, and prices every call (the eval receipts).
import type { ArtemisConfig, Provider } from "../config.ts";
import { ConfigError, SpendCapError } from "../errors.ts";
import { realSleep, withBackoff, type Sleep } from "../util/backoff.ts";
import { costOf, priceFor } from "./prices.ts";
import { AnthropicAdapter } from "./providers/anthropic.ts";
import { GoogleAdapter } from "./providers/google.ts";
import { OPENROUTER_BASE_URL, OpenAIAdapter } from "./providers/openai.ts";
import type { CallTrace, CompletionRequest, CompletionResult, ProviderAdapter } from "./types.ts";

export * from "./types.ts";

export type AdapterFactory = (provider: Provider, key: string) => ProviderAdapter;

export const defaultAdapterFactory: AdapterFactory = (provider, key) => {
  switch (provider) {
    case "anthropic":
      return new AnthropicAdapter(key);
    case "openai":
      return new OpenAIAdapter(key);
    case "openrouter":
      return new OpenAIAdapter(key, { baseURL: OPENROUTER_BASE_URL, service: "openrouter" });
    case "google":
      return new GoogleAdapter(key);
  }
};

export interface GatewayOptions {
  config: ArtemisConfig;
  /** Spend already recorded today in Quiver (spend("day")) when the run started. */
  daySpentUsd?: number;
  /** Override the job cap (carry-out shares the job cap per decision). */
  perJobUsd?: number;
  adapterFactory?: AdapterFactory;
  /** Waits between 429 retries (1 then 5 minutes). */
  sleep?: Sleep;
  /** Epoch ms the run must finish by; a 429 wait that would cross it is not taken. */
  deadline?: number;
  now?: () => number;
}

export class Gateway {
  readonly traces: CallTrace[] = [];
  private readonly config: ArtemisConfig;
  private readonly daySpentUsd: number;
  private readonly perJobUsd: number;
  private readonly factory: AdapterFactory;
  private readonly adapters = new Map<Provider, ProviderAdapter>();
  private readonly sleep: Sleep;
  private readonly deadline: number | undefined;
  private readonly clock: () => number;

  constructor(opts: GatewayOptions) {
    this.sleep = opts.sleep ?? realSleep;
    this.deadline = opts.deadline;
    this.clock = opts.now ?? Date.now;
    this.config = opts.config;
    this.daySpentUsd = opts.daySpentUsd ?? 0;
    this.perJobUsd = opts.perJobUsd ?? opts.config.models.spend.perJobUsd;
    this.factory = opts.adapterFactory ?? defaultAdapterFactory;
  }

  /** Paid calls outside the model (treg_call), counted toward the same caps. */
  readonly externalCosts: { purpose: string; costUsd: number }[] = [];

  get costUsd(): number {
    return this.traces.reduce((sum, t) => sum + t.costUsd, 0) + this.externalCosts.reduce((sum, c) => sum + c.costUsd, 0);
  }

  /** Records a non-model cost; throws SpendCapError when it crossed a cap. */
  recordCost(purpose: string, costUsd: number): void {
    this.externalCosts.push({ purpose, costUsd });
    this.checkCaps();
  }

  /** Room left under the tighter of the two caps. */
  remainingUsd(): number {
    const job = this.costUsd;
    return Math.max(0, Math.min(this.perJobUsd - job, this.config.models.spend.perDayUsd - (this.daySpentUsd + job)));
  }

  get tokens(): { input: number; output: number } {
    return this.traces.reduce(
      (acc, t) => ({ input: acc.input + t.inputTokens, output: acc.output + t.outputTokens }),
      { input: 0, output: 0 },
    );
  }

  /** Providers that have a key in config. */
  availableProviders(): Provider[] {
    return (Object.entries(this.config.models.keys) as [Provider, string | undefined][])
      .filter(([, key]) => Boolean(key))
      .map(([p]) => p);
  }

  modelFor(req: Pick<CompletionRequest, "tier" | "model">): string {
    return req.model ?? this.config.models[req.tier];
  }

  /** Throws SpendCapError when either cap has been reached. */
  checkCaps(): void {
    const job = this.costUsd;
    if (job >= this.perJobUsd) throw new SpendCapError("job", this.perJobUsd, job);
    const day = this.daySpentUsd + job;
    if (day >= this.config.models.spend.perDayUsd) throw new SpendCapError("day", this.config.models.spend.perDayUsd, day);
  }

  async complete(req: CompletionRequest): Promise<CompletionResult> {
    const provider = req.provider ?? this.config.models.provider;
    const model = this.modelFor(req);
    const price = priceFor(model, this.config.models.prices);
    this.checkCaps();
    const adapter = this.adapterFor(provider);
    const purpose = req.purpose ?? "complete";
    const run = async (): Promise<CompletionResult> => {
      const started = Date.now();
      // A 429 backs off 1 then 5 minutes, then fails the run (which raises a decision).
      const res = await withBackoff(() => adapter.complete(model, req), {
        sleep: this.sleep,
        canWait: (ms) => this.deadline === undefined || this.clock() + ms < this.deadline,
      });
      const costUsd = costOf(res.usage, price);
      const traceRow: CallTrace = {
        purpose,
        tier: req.tier,
        provider,
        model,
        inputTokens: res.usage.inputTokens,
        outputTokens: res.usage.outputTokens,
        costUsd,
        ms: Date.now() - started,
      };
      this.traces.push(traceRow);
      return { ...res, provider, model, costUsd };
    };
    const result = await run();
    // Crossing a cap fails the job here; the runner turns it into a decision.
    this.checkCaps();
    return result;
  }

  private adapterFor(provider: Provider): ProviderAdapter {
    const existing = this.adapters.get(provider);
    if (existing) return existing;
    const key = this.config.models.keys[provider];
    if (!key) throw new ConfigError(`no key for provider ${provider} in config.models.keys`);
    const adapter = this.factory(provider, key);
    this.adapters.set(provider, adapter);
    return adapter;
  }
}

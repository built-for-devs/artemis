import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { configFromEnv, DEFAULTS, defineConfig, loadConfig, merge, parseConfig } from "../src/config.ts";
import { ConfigError } from "../src/errors.ts";

describe("config", () => {
  it("reads provider, tier models, keys and caps from the environment", async () => {
    const cfg = await loadConfig(undefined, {
      ANTHROPIC_API_KEY: "sk-ant-1",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "sk-or-1",
      ARTEMIS_PROVIDER: "openrouter",
      ARTEMIS_MODEL_DRAFT: "anthropic/claude-sonnet-5-5",
      ARTEMIS_MODEL_JUDGE: "anthropic/claude-haiku-5-5",
      ARTEMIS_SPEND_PER_SKILL_USD: "1.5",
      ARTEMIS_SPEND_PER_DAY_USD: "10",
    });
    expect(cfg.models).toMatchObject({ provider: "openrouter", draft: "anthropic/claude-sonnet-5-5", judge: "anthropic/claude-haiku-5-5", keys: { anthropic: "sk-ant-1", openrouter: "sk-or-1" }, spend: { perJobUsd: 1.5, perDayUsd: 10 } });
    expect(cfg.models.keys.openai).toBeUndefined();
  });

  it("uses the documented defaults and names the missing key", async () => {
    const cfg = parseConfig(configFromEnv({ ANTHROPIC_API_KEY: "k" }));
    expect(cfg.models).toMatchObject({ provider: DEFAULTS.provider, draft: DEFAULTS.draft, judge: DEFAULTS.judge, spend: { perJobUsd: 2, perDayUsd: 20 } });
    await expect(loadConfig(undefined, {})).rejects.toThrow(/no key for the provider/);
    expect(() => configFromEnv({ ARTEMIS_SPEND_PER_DAY_USD: "-1" })).toThrow(ConfigError);
    expect(() => parseConfig(configFromEnv({ ANTHROPIC_API_KEY: "k", ARTEMIS_SPEND_PER_SKILL_USD: "30" }))).toThrow(/must not exceed/);
  });

  it("merges an artemis.config.ts default export over the environment", async () => {
    const dir = mkdtempSync(join(tmpdir(), "artemis-config-"));
    const file = join(dir, "artemis.config.ts");
    writeFileSync(file, `export default ${JSON.stringify(defineConfig({ models: { judge: "claude-sonnet-5-5" } }))};\n`);
    const cfg = await loadConfig(file, { ANTHROPIC_API_KEY: "k" });
    expect(cfg.models.judge).toBe("claude-sonnet-5-5");
    expect(cfg.models.keys.anthropic).toBe("k");
    await expect(loadConfig(join(dir, "missing.ts"), {})).rejects.toThrow(/not found/);
    const empty = join(dir, "empty.ts");
    writeFileSync(empty, "export const x = 1;\n");
    await expect(loadConfig(empty, { ANTHROPIC_API_KEY: "k" })).rejects.toThrow(/no default export/);
    expect(merge({ a: { b: 1, c: 2 }, d: [1] }, { a: { b: 3 }, d: [2] })).toEqual({ a: { b: 3, c: 2 }, d: [2] });
  });
});

import { ESLint } from "eslint";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

function loadConfig(): readonly unknown[] {
  const loaded: unknown = createRequire(import.meta.url)("../eslint.config.mjs");
  if (Array.isArray(loaded)) return loaded;
  if (loaded && typeof loaded === "object" && "default" in loaded) {
    const exported = loaded.default;
    if (Array.isArray(exported)) return exported;
  }
  throw new Error("eslint.config.mjs did not export a config array");
}

const eslintConfig = loadConfig();

/**
 * The lint-probe fixture is globally ignored in the shipped config so
 * `eslint .` stays green; the shipped config minus its global ignores is
 * applied here directly, proving the real zone rules fire on the real
 * fixture (kickoff W-00.1: a known-bad import keeps the rule honest).
 */
const probes = eslintConfig.filter((entry): entry is Record<string, unknown> => {
  if (typeof entry !== "object" || entry === null) return false;
  return !("ignores" in entry);
});

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: probes,
});

describe("layer-boundary zones", () => {
  it("flags an L1 file importing an L5 route layer", async () => {
    const [result] = await eslint.lintFiles(["src/lib/lint-probe.fixture.ts"]);
    expect(result).toBeDefined();
    const violations =
      result?.messages.filter((message) => message.ruleId === "import/no-restricted-paths") ?? [];
    expect(violations).not.toHaveLength(0);
  });

  it("keeps a real L1 module free of zone violations", async () => {
    const [result] = await eslint.lintFiles(["src/lib/return-to.ts"]);
    expect(result).toBeDefined();
    const violations =
      result?.messages.filter((message) => message.ruleId === "import/no-restricted-paths") ?? [];
    expect(violations).toHaveLength(0);
  });
});

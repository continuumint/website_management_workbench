import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * Five-layer import zones (docs/DEVELOPMENT_PLAN.md §3). One-way downward:
 * L1 foundation (lib, types, gql, styles) → L2 infrastructure (server,
 * clients) → L3 kit components → L4 features → L5 routes. Higher layers and
 * feature-to-feature imports are violations. The gateway fetch lives in
 * src/server and src/clients only.
 */

const HIGHER_THAN_L1 = [
  "./src/server/**",
  "./src/clients/**",
  "./src/components/**",
  "./src/features/**",
  "./src/app/**",
];

const HIGHER_THAN_L2 = ["./src/components/**", "./src/features/**", "./src/app/**"];

const featureAreas = ["sites", "assistant", "leads", "connections"];

const featureZones = featureAreas.map((area) => ({
  target: `./src/features/${area}`,
  from: [
    "./src/app/**",
    ...featureAreas
      .filter((other) => other !== area)
      .map((other) => `./src/features/${other}/**`),
  ],
}));

const layerZones = [
  ...["./src/lib", "./src/types", "./src/gql"].map((target) => ({
    target,
    from: HIGHER_THAN_L1,
  })),
  // The two L2 folders stay closed to each other; server modules may import
  // one another (the session reads the identity client).
  { target: "./src/server", from: [...HIGHER_THAN_L2, "./src/clients/**"] },
  { target: "./src/clients", from: [...HIGHER_THAN_L2, "./src/server/**"] },
  {
    target: "./src/components",
    from: [...HIGHER_THAN_L2, "./src/server/**", "./src/clients/**"],
  },
  ...featureZones,
];

// The lint-probe fixture is globally ignored so `eslint .` stays green; it is
// linted directly by tests/lint-zones.test.ts, which expects a violation.
const IGNORED_LINT_PROBES = ["src/lib/lint-probe.fixture.ts"];

const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "coverage/**",
      "next-env.d.ts",
      // Kickoff analysis, not application source.
      "docs/**",
      ...IGNORED_LINT_PROBES,
    ],
  },
  // eslint-config-next 16 ships native flat configs (no eslintrc shim).
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    settings: {
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: ["./tsconfig.json"],
        },
      },
    },
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: layerZones,
        },
      ],
    },
  },
  {
    files: [
      "src/lib/**",
      "src/types/**",
      "src/gql/**",
      "src/components/**",
      "src/features/**",
      "src/app/**",
      "src/middleware.ts",
    ],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "Gateway calls are confined to src/server and src/clients (single server-only fetch path).",
        },
      ],
    },
  },
];

export default eslintConfig;

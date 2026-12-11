import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig sets "jsx": "preserve" for Next/SWC; tests must emit JSX calls.
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts?(x)"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // server-only throws when resolved outside a react-server condition;
      // tests import server modules, so it maps to an empty stub.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only-stub.mjs"),
    },
  },
});

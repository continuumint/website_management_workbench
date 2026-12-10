/**
 * Lint probe for tests/lint-zones.test.ts: an L1 foundation file importing a
 * higher layer must violate the layer zones. Deliberately listed in the
 * eslint config's global ignores so `eslint .` stays green while the test
 * lints this file on its own and expects the import/no-restricted-paths
 * error.
 */
import RootLayout from "@/app/layout";

export const probe = RootLayout;

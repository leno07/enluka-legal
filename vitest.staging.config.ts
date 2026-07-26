import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Staging integration config (Milestone 2D). Runs ONLY the `*.staging.test.ts`
// suites under __tests__/integration/. Those suites guard themselves with the
// staging environment guard (skipIf) so they execute real assertions against a
// confirmed staging deployment and skip — visibly — anywhere else. They never run
// in the default `npm run test` (excluded there) and never target production.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    globals: false,
    include: ["__tests__/integration/**/*.staging.test.ts"],
    // Long enough for real network/database round-trips against staging.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});

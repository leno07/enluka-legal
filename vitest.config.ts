import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Vitest configuration for the Enluka LexSuite safety harness (Milestone 1A).
// - `vite-tsconfig-paths` respects the project's `@/*` -> `./src/*` alias.
// - Default environment is Node; component tests opt into jsdom with a
//   `// @vitest-environment jsdom` docblock at the top of the file.
// - Playwright e2e specs (`e2e/**`, `*.spec.ts`) are excluded so Vitest and
//   Playwright never try to run each other's files.
export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "node",
    globals: false,
    setupFiles: ["./vitest.setup.ts"],
    include: [
      "__tests__/**/*.test.{ts,tsx}",
      "src/**/*.test.{ts,tsx}",
    ],
    exclude: [
      "node_modules/**",
      ".next/**",
      "docs/**",
      "e2e/**",
      "**/*.spec.ts",
      // Staging integration suites run only via the explicit `test:*:staging`
      // scripts (they require a real, confirmed staging environment).
      "__tests__/integration/**",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary", "html"],
      // Only measure real application source.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/generated/**",
        "src/**/*.test.{ts,tsx}",
        "src/**/*.d.ts",
        "src/components/ui/**", // vendored shadcn primitives
        "**/*.config.*",
        "docs/**",
        ".next/**",
        "node_modules/**",
      ],
    },
  },
});

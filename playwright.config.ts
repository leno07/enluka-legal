import { defineConfig, devices } from "@playwright/test";

// Milestone 1A smoke suite. Runs the already-built production app on a dedicated
// port and checks only stable, high-value flows. The dummy env values let
// `next start` boot for the static/redirect smoke paths, which do not touch the
// database; they are never used against a real environment.
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ??
        "postgresql://placeholder:placeholder@localhost:5432/placeholder",
      JWT_SECRET: process.env.JWT_SECRET ?? "e2e-smoke-secret-not-for-production",
    },
  },
});

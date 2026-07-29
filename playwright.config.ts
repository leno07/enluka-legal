import { defineConfig, devices } from "@playwright/test";

// Milestone 1A/2A smoke suite. Two production servers on dedicated ports let us
// test both flag states without changing the existing (flag-OFF) assertions:
//   - PORT_OFF: new_app_shell OFF  -> existing shell / redirect behaviour
//   - PORT_ON:  new_app_shell ON   -> new LexSuite landing, sign-in and shell
// Dummy env values let `next start` boot for static/redirect smoke paths, which
// do not touch the database; they are never used against a real environment.
const PORT_OFF = Number(process.env.E2E_PORT ?? 3100);
const PORT_ON = PORT_OFF + 1;

const baseEnv = {
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  JWT_SECRET: process.env.JWT_SECRET ?? "e2e-smoke-secret-not-for-production",
};

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: { trace: "on-first-retry" },
  projects: [
    {
      name: "chromium",
      testIgnore: /(new-shell|research)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT_OFF}` },
    },
    {
      name: "new-shell",
      testMatch: /(new-shell|research)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT_ON}` },
    },
  ],
  webServer: [
    {
      command: `npm run start -- -p ${PORT_OFF}`,
      url: `http://localhost:${PORT_OFF}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: baseEnv,
    },
    {
      command: `npm run start -- -p ${PORT_ON}`,
      url: `http://localhost:${PORT_ON}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...baseEnv,
        FEATURE_NEW_APP_SHELL: "on",
        FEATURE_MATTER_PULSE: "on",
        FEATURE_WORK_QUEUE_V2: "on",
        FEATURE_MATTER_COMMAND_CENTRE: "on",
        FEATURE_CLIENT_360: "on",
        FEATURE_DOCUMENT_WORKSPACE_V2: "on",
        FEATURE_DOCUMENT_VERSIONING: "on",
        FEATURE_DOCUMENT_SECURE_SHARING: "on",
        // Milestone 3Q-R2A: enable the role workspaces + legal research surface so
        // the research routes exist on the flag-ON server. Provider is fake; these
        // flags never weaken auth (the edge middleware still protects /research).
        FEATURE_ROLE_WORKSPACES_V2: "on",
        FEATURE_LEGAL_RESEARCH_WORKSPACE: "on",
        // AI provider stays fake in every e2e server.
        AI_PROVIDER_MODE: "fake",
      },
    },
  ],
});

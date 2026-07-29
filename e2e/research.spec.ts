import { test, expect } from "@playwright/test";

/**
 * Legal Research workspace smoke (Milestone 3Q-R2A). Runs against the flag-ON
 * server (role workspaces + legal research enabled, fake provider). These
 * assertions are DATABASE-INDEPENDENT: they verify the edge middleware protects
 * every research route and API before any data access. Data-backed flows
 * (populated search results, memo lists, matter research) require a seeded test
 * database and are documented as staging-dependent in the R2A report.
 */

test("unauthenticated /research redirects to the login screen", async ({ page }) => {
  await page.goto("/research");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Work email")).toBeVisible();
});

test("every research sub-route is protected by the edge middleware", async ({ page }) => {
  for (const path of [
    "/research/search",
    "/research/saved",
    "/research/memos",
    "/research/matters",
    "/research/current-awareness",
    "/research/providers",
    "/research/requests",
    "/research/citations",
  ]) {
    await page.goto(path);
    await expect(page, `expected ${path} to redirect to login`).toHaveURL(/\/login/);
  }
});

test("research API refuses unauthenticated access (401)", async ({ request }) => {
  const res = await request.get("/api/research/providers");
  expect(res.status()).toBe(401);
});

test("the login redirect preserves the intended research destination", async ({ page }) => {
  await page.goto("/research/search");
  await expect(page).toHaveURL(/redirect=%2Fresearch%2Fsearch|redirect=\/research\/search/);
});

import { test, expect } from "@playwright/test";

// High-value, low-brittleness smoke flows. No assertions on colours, spacing or
// long copy — only that pages load, the sign-in form renders, and protected
// content is not exposed to an unauthenticated visitor.

test("landing page loads without a page-level error", async ({ page }) => {
  const response = await page.goto("/");
  expect(response, "no response for /").not.toBeNull();
  expect(response!.status()).toBeLessThan(400);
  await expect(page.locator("body")).toBeVisible();
  // Next.js renders its error overlay/route inside an element with this text on
  // an unhandled error; assert we did not land on it.
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("sign-in page renders the login form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Sign in to Enluka Legal")).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
});

test("protected route does not expose content to an unauthenticated user", async ({ page }) => {
  await page.goto("/dashboard");
  // The edge middleware must redirect to /login before any dashboard content.
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

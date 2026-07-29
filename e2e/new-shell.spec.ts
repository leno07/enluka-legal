import { test, expect } from "@playwright/test";

// Runs against the flag-ON server (new_app_shell + matter_pulse). Verifies the
// new landing, sign-in and protected-route behaviour, plus basic accessibility
// and mobile responsiveness. No pixel-perfect screenshot assertions.

test("landing page renders the new hero and CTAs without error", async ({ page }) => {
  const res = await page.goto("/");
  expect(res, "no response for /").not.toBeNull();
  expect(res!.status()).toBeLessThan(400);
  // The hero uses an animated rotating word ("clarity"/"control"/…); assert the
  // stable prefix so the test does not depend on animation timing. The rotating
  // word keeps an accessible text equivalent, so the heading always has a name.
  const heading = page.getByRole("heading", { name: /run every matter with/i });
  await expect(heading).toBeVisible();
  await expect(heading).not.toHaveText(/^\s*Run every matter with\s*\.?\s*$/i);
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
  // There are two "Request a demonstration" CTAs (hero + secondary); both are valid.
  await expect(page.getByRole("link", { name: /request a demonstration/i }).first()).toBeVisible();
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("new sign-in screen renders labelled fields and a show/hide control", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByLabel("Work email")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Show password" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("sign-in has no horizontal overflow at a 390px mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/login");
  await expect(page.getByLabel("Work email")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

test("landing has no horizontal overflow at a 375px mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

test("sign-in is keyboard reachable", async ({ page }) => {
  await page.goto("/login");
  const email = page.getByLabel("Work email");
  await email.focus();
  await expect(email).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
});

test("a protected route still redirects an unauthenticated user to sign-in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});

test("the Work Queue route requires authentication (flags on)", async ({ page }) => {
  const res = await page.goto("/work");
  expect(res!.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("a matter route requires authentication (Command Centre flag on)", async ({ page }) => {
  await page.goto("/matters/some-matter-id");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("the Clients list requires authentication (Client 360 flag on)", async ({ page }) => {
  const res = await page.goto("/clients");
  expect(res!.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("a Client 360 route requires authentication", async ({ page }) => {
  await page.goto("/clients/some-client-id");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("the Document Workspace requires authentication (flag on)", async ({ page }) => {
  const res = await page.goto("/documents");
  expect(res!.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("a document detail route requires authentication", async ({ page }) => {
  await page.goto("/documents/some-document-id");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("a public share link with an invalid token shows a generic unavailable state", async ({ page }) => {
  // /share is public (no auth). An invalid token must reveal nothing — just a
  // generic "unavailable" message, never a document name or matter detail.
  await page.goto("/share/document/this-token-does-not-exist");
  // The page validates the token via a fetch; against the e2e placeholder database
  // the connection takes a few seconds to fail before the component settles on the
  // "unavailable" state. Wait for that terminal state (behaviour is correct; the
  // fetch is simply slow under the placeholder DB) rather than racing a 5s default.
  await expect(page.getByRole("heading", { name: "This link is unavailable" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Application error")).toHaveCount(0);
});

test("the public share page has no horizontal overflow at a 375px mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/share/document/this-token-does-not-exist");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

import "@testing-library/jest-dom/vitest";

// Deterministic secret for auth token tests. Never used outside the test runner.
// Does not touch production env; only sets a default when one is absent.
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = "milestone-1a-test-secret-not-for-production";
}

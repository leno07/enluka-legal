import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Unmount React trees after each test. With `globals: false`, RTL does not
// register this automatically, so component DOM would otherwise accumulate
// across `it` blocks. A no-op in Node-environment tests (nothing mounted).
afterEach(() => {
  cleanup();
});

// Deterministic secret for auth token tests. Never used outside the test runner.
// Does not touch production env; only sets a default when one is absent.
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = "milestone-1a-test-secret-not-for-production";
}

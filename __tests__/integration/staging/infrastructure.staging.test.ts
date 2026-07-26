import { describe, it, expect } from "vitest";
import { stagingReady, stagingSkipReason, stagingBaseUrl } from "./_staging-guard";

/**
 * Staging infrastructure reachability (Milestone 2D, Part I). Runs ONLY when the
 * environment guard confirms a staging deployment; otherwise skips with a visible
 * reason. These assertions probe the real staging web/health surface without
 * touching production and without logging secrets.
 */
describe.skipIf(!stagingReady)(`staging infrastructure [${stagingSkipReason || "READY"}]`, () => {
  it("exposes a reachable web health surface", async () => {
    expect(stagingBaseUrl, "STAGING_BASE_URL must be set").not.toBe("");
    const res = await fetch(`${stagingBaseUrl}/`);
    expect(res.status).toBeLessThan(500);
  });

  it("serves the public share route with a generic response for an invalid token", async () => {
    const res = await fetch(`${stagingBaseUrl}/api/share/document/invalid-token-probe`);
    // Never a 5xx, never a disclosure — a generic unavailable/blocked response.
    expect([404, 429]).toContain(res.status);
  });
});

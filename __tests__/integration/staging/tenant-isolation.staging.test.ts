import { describe, it, expect } from "vitest";
import { stagingReady, stagingSkipReason, stagingBaseUrl } from "./_staging-guard";

/**
 * API-level tenant-isolation checks against staging (Milestone 2D, Part K). Runs
 * ONLY in a confirmed staging environment with two fictional firms provisioned and
 * their access tokens supplied via env (STAGING_FIRM_A_TOKEN, and a Firm-B resource
 * id STAGING_FIRM_B_MATTER_ID / _DOCUMENT_ID). A Firm-A token must never read a
 * Firm-B resource; guessed ids must return a safe 404 with no existence disclosure.
 * No confidential values are asserted in the report.
 */
const firmAToken = process.env.STAGING_FIRM_A_TOKEN ?? "";
const firmBMatterId = process.env.STAGING_FIRM_B_MATTER_ID ?? "";
const firmBDocumentId = process.env.STAGING_FIRM_B_DOCUMENT_ID ?? "";
const ready = stagingReady && !!firmAToken && !!firmBMatterId && !!firmBDocumentId;
const reason = ready ? "READY" : stagingSkipReason || "firm A/B fixtures not configured";

function authGet(path: string) {
  return fetch(`${stagingBaseUrl}${path}`, { headers: { Authorization: `Bearer ${firmAToken}` } });
}

describe.skipIf(!ready)(`staging tenant isolation [${reason}]`, () => {
  it("Firm A cannot read a Firm B matter (safe 404)", async () => {
    const res = await authGet(`/api/matters/${firmBMatterId}/command-centre`);
    expect(res.status).toBe(404);
  });

  it("Firm A cannot read a Firm B document", async () => {
    const res = await authGet(`/api/documents/${firmBDocumentId}`);
    expect(res.status).toBe(404);
  });

  it("Firm A cannot read Firm B document versions", async () => {
    const res = await authGet(`/api/documents/${firmBDocumentId}/versions`);
    expect([404]).toContain(res.status);
  });

  it("Firm A cannot download a Firm B document", async () => {
    const res = await authGet(`/api/documents/${firmBDocumentId}/download?mode=download`);
    expect(res.status).toBe(404);
  });

  it("a guessed non-existent id does not disclose existence", async () => {
    const res = await authGet(`/api/documents/definitely-not-a-real-id`);
    expect(res.status).toBe(404);
  });
});

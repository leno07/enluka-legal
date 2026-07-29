import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { __resetFeatureFlagProviders } from "@/lib/feature-flags";
import { researchAccessDecision, memoApprovalDecision } from "@/lib/legal-research/route-guard";
import type { TenantContext } from "@/lib/tenant-context";

/**
 * Research route authorization (s.11). The legal_research_workspace flag chain and
 * the research capability are enforced; System Administrators are excluded.
 */
const FLAG_ENV = ["FEATURE_NEW_APP_SHELL", "FEATURE_ROLE_WORKSPACES_V2", "FEATURE_LEGAL_RESEARCH_WORKSPACE"];

function tenant(role: TenantContext["role"]): TenantContext {
  return { firmId: "f", userId: "u", role };
}

describe("research route guard", () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    __resetFeatureFlagProviders();
    for (const k of FLAG_ENV) saved[k] = process.env[k];
  });
  afterEach(() => {
    for (const k of FLAG_ENV) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });
  const enableFlag = () => FLAG_ENV.forEach((k) => (process.env[k] = "true"));

  it("returns 404 (feature disabled) when the flag chain is off", () => {
    for (const k of FLAG_ENV) delete process.env[k];
    const d = researchAccessDecision(tenant("SOLICITOR"));
    expect(d.allowed).toBe(false);
    expect(d.status).toBe(404);
  });

  it("allows a solicitor when the flag is on", () => {
    enableFlag();
    expect(researchAccessDecision(tenant("SOLICITOR")).allowed).toBe(true);
  });

  it("forbids a System Administrator even with the flag on (403)", () => {
    enableFlag();
    const d = researchAccessDecision(tenant("ADMIN"));
    expect(d.allowed).toBe(false);
    expect(d.status).toBe(403);
    expect(d.code).toBe("FORBIDDEN");
  });

  it("memo approval requires senior review rights (paralegal forbidden, solicitor allowed)", () => {
    enableFlag();
    expect(memoApprovalDecision(tenant("PARALEGAL")).allowed).toBe(false);
    expect(memoApprovalDecision(tenant("SOLICITOR")).allowed).toBe(true);
    expect(memoApprovalDecision(tenant("ADMIN")).status).toBe(403);
  });
});

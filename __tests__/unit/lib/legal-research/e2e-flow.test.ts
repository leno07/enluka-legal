import { describe, it, expect } from "vitest";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import { registeredProviders } from "@/lib/legal-research/providers";
import { runResearchE2E } from "@/lib/legal-research/e2e-flow";
import type { LegalResearchContext } from "@/lib/legal-research/contracts";

const solicitor = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const paralegal = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });
const admin = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });

const ctx: LegalResearchContext = { firmId: "f", userId: "u", role: "SOLICITOR", matterId: "m1", entitlements: { firmEntitlements: [], userEntitlements: [] } };
const providers = registeredProviders();

describe("research end-to-end flow (fake providers, s.12)", () => {
  it("completes request -> memo -> approve -> matter link with an audit trail", async () => {
    const result = await runResearchE2E({ providers }, {
      workspace: solicitor,
      context: ctx,
      hasMatterAccess: true,
      matterId: "m1",
      question: "Is there a duty of care?",
      jurisdiction: "EW",
      searchTerms: "fictional",
      reviewer: { workspace: solicitor, reason: "authorities verified" },
      approve: true,
    });
    expect(result.completed).toBe(true);
    expect(result.memoReviewState).toBe("APPROVED");
    expect(result.linkedToMatter).toBe(true);
    const actions = result.auditTrail.map((a) => a.action);
    expect(actions).toContain("RESEARCH_SEARCH");
    expect(actions).toContain("RESEARCH_MEMO_DRAFTED");
    expect(actions).toContain("RESEARCH_MEMO_APPROVED");
    expect(actions).toContain("RESEARCH_MEMO_LINKED");
  });

  it("blocks at matter authorisation without matter access", async () => {
    const result = await runResearchE2E({ providers }, {
      workspace: solicitor, context: ctx, hasMatterAccess: false, matterId: "m1",
      question: "q", jurisdiction: "EW", searchTerms: "fictional",
      reviewer: { workspace: solicitor, reason: "x" }, approve: true,
    });
    expect(result.completed).toBe(false);
    expect(result.blockedAt).toBe("matter-authorisation");
  });

  it("a System Administrator is blocked at entitlement (never links research)", async () => {
    const result = await runResearchE2E({ providers }, {
      workspace: admin, context: { ...ctx, role: "ADMIN" }, hasMatterAccess: true, matterId: "m1",
      question: "q", jurisdiction: "EW", searchTerms: "fictional",
      reviewer: { workspace: admin }, approve: true,
    });
    expect(result.completed).toBe(false);
    expect(result.blockedAt).toBe("entitlement");
    expect(result.linkedToMatter).toBe(false);
  });

  it("a paralegal reviewer cannot approve — the flow blocks at review, no matter link", async () => {
    const result = await runResearchE2E({ providers }, {
      workspace: solicitor, context: ctx, hasMatterAccess: true, matterId: "m1",
      question: "q", jurisdiction: "EW", searchTerms: "fictional",
      reviewer: { workspace: paralegal, reason: "looks fine" }, approve: true,
    });
    expect(result.completed).toBe(false);
    expect(result.blockedAt).toBe("review");
    expect(result.approved).toBe(false);
    expect(result.linkedToMatter).toBe(false);
  });

  it("rejecting a memo completes the flow as REJECTED without linking", async () => {
    const result = await runResearchE2E({ providers }, {
      workspace: solicitor, context: ctx, hasMatterAccess: true, matterId: "m1",
      question: "q", jurisdiction: "EW", searchTerms: "fictional",
      reviewer: { workspace: solicitor }, approve: false,
    });
    expect(result.completed).toBe(true);
    expect(result.memoReviewState).toBe("REJECTED");
    expect(result.linkedToMatter).toBe(false);
  });
});

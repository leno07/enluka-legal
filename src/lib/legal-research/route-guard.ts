import type { TenantContext } from "@/lib/tenant-context";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import { isLegalResearchWorkspaceEnabled, type FeatureFlagContext } from "@/lib/feature-flags";
import { canUseResearch, canApproveResearchMemo } from "./entitlements";

/**
 * Legal-research route authorization (Milestone 3Q-R1, s.11).
 *
 * A single, testable decision the research API routes use, so authorization is
 * verified without mocking Next internals. Two gates: the `legal_research_workspace`
 * feature flag (404 when off, to avoid disclosing the surface) and the research
 * capability `matter.confidentialContent` (403), which excludes System
 * Administrators. Memo approval additionally needs senior review rights.
 */

export type RouteDecision = Readonly<{ allowed: boolean; status: 200 | 403 | 404; code: "OK" | "FEATURE_DISABLED" | "FORBIDDEN" }>;

export function researchAccessDecision(tenant: TenantContext, flags?: FeatureFlagContext): RouteDecision {
  if (!isLegalResearchWorkspaceEnabled(flags ?? tenant)) {
    return { allowed: false, status: 404, code: "FEATURE_DISABLED" };
  }
  const workspace = buildWorkspaceContext(tenant);
  if (!canUseResearch(workspace)) {
    return { allowed: false, status: 403, code: "FORBIDDEN" };
  }
  return { allowed: true, status: 200, code: "OK" };
}

export function memoApprovalDecision(tenant: TenantContext, flags?: FeatureFlagContext): RouteDecision {
  const base = researchAccessDecision(tenant, flags);
  if (!base.allowed) return base;
  const workspace = buildWorkspaceContext(tenant);
  if (!canApproveResearchMemo(workspace)) {
    return { allowed: false, status: 403, code: "FORBIDDEN" };
  }
  return { allowed: true, status: 200, code: "OK" };
}

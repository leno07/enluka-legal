import type {
  LegalResearchContext,
  LegalResearchProvider,
  LegalResearchProviderCapabilities,
} from "../contracts";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

/**
 * Legal-research entitlements (Milestone 3P, s.5, s.16).
 *
 * Two independent gates protect research content:
 *  1. WORKSPACE capability — a person may only use research if their persona holds
 *     `matter.confidentialContent`. This EXCLUDES System Administrators, who never
 *     access research content on the basis of platform administration (s.16).
 *  2. PROVIDER entitlement — a firm/user may only use a provider they are licensed
 *     for. A feature flag NEVER creates an entitlement; entitlement is data resolved
 *     server-side.
 *
 * Both must pass. Pure and testable.
 */

/** Whether the workspace persona may use the research capability at all. */
export function canUseResearch(workspace: Pick<WorkspaceContext, "has">): boolean {
  // Research is confidential, matter-linked legal work. System Administrators lack
  // matter.confidentialContent, so they are excluded by construction.
  return workspace.has("matter.confidentialContent");
}

/** Whether the workspace persona may request an AI research memo (prepare). */
export function canRequestResearchMemo(workspace: Pick<WorkspaceContext, "has">): boolean {
  return workspace.has("matter.confidentialContent") && workspace.has("ai.prepare");
}

/** Whether the workspace persona may APPROVE a research memo (senior legal review). */
export function canApproveResearchMemo(workspace: Pick<WorkspaceContext, "has">): boolean {
  return workspace.has("ai.reviewHighRisk");
}

export type ProviderUsability = Readonly<{
  usable: boolean;
  code: "OK" | "FIRM_NOT_ENTITLED" | "USER_NOT_ENTITLED";
  reason: string;
}>;

/**
 * Whether a provider is usable for a context, given its declared entitlement
 * requirements. Fails closed on any missing entitlement.
 */
export function evaluateProviderEntitlement(
  providerKey: string,
  capabilities: LegalResearchProviderCapabilities,
  context: LegalResearchContext,
): ProviderUsability {
  if (capabilities.requiresFirmEntitlement && !context.entitlements.firmEntitlements.includes(providerKey)) {
    return { usable: false, code: "FIRM_NOT_ENTITLED", reason: "The firm is not entitled to this provider." };
  }
  if (capabilities.requiresUserEntitlement && !context.entitlements.userEntitlements.includes(providerKey)) {
    return { usable: false, code: "USER_NOT_ENTITLED", reason: "You are not entitled to this provider." };
  }
  return { usable: true, code: "OK", reason: "Provider is available." };
}

export interface ProviderAvailability {
  providerKey: string;
  providerDisplayName: string;
  usable: boolean;
  code: ProviderUsability["code"];
  reason: string;
}

/** Resolve which providers a context may actually use (entitlement only). */
export function resolveUsableProviders(
  providers: readonly LegalResearchProvider[],
  context: LegalResearchContext,
): ProviderAvailability[] {
  return providers.map((p) => {
    const decision = evaluateProviderEntitlement(p.providerKey, p.capabilities(), context);
    return {
      providerKey: p.providerKey,
      providerDisplayName: p.providerDisplayName,
      usable: decision.usable,
      code: decision.code,
      reason: decision.reason,
    };
  });
}

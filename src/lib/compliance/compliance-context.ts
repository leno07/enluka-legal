import type { TenantContext } from "@/lib/tenant-context";
import {
  capabilitiesFor,
  personaHasCapability,
} from "@/lib/workspaces/workspace-capabilities";
import { isComplianceReady } from "@/lib/workspaces/workspace-persona-resolver";
import { navigationFor } from "@/lib/workspaces/workspace-navigation";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

/**
 * Compliance workspace context (Milestone 3N, s.3).
 *
 * The Compliance Officer is a SECONDARY workspace layered over the existing role
 * system: a compliance-entitled user (MLRO / Deputy MLRO / COLP / authorised
 * compliance staff) keeps their ordinary primary persona for day-to-day work and
 * additionally operates the Compliance Workspace. Entitlement is derived only from
 * the trusted role via {@link isComplianceReady}, which excludes System
 * Administrators — administration never inherits compliance authority.
 *
 * A non-entitled role (including ADMIN / SYSTEM_ADMIN) returns null: the compliance
 * workspace, routes and view models must fail closed on null.
 */
export function buildComplianceWorkspaceContext(tenant: TenantContext): WorkspaceContext | null {
  if (!isComplianceReady(tenant.role)) {
    return null;
  }
  const persona = "COMPLIANCE_OFFICER" as const;
  const capabilities = capabilitiesFor(persona);
  return {
    firmId: tenant.firmId,
    userId: tenant.userId,
    role: tenant.role,
    persona,
    capabilities,
    complianceReady: true,
    // The compliance persona's own navigation; the reserved group is not appended.
    navigation: navigationFor(persona),
    has: (capability) => personaHasCapability(persona, capability),
  };
}

/** Whether a trusted role may operate the Compliance Workspace (never the browser). */
export function isComplianceEntitled(role: TenantContext["role"]): boolean {
  return isComplianceReady(role);
}

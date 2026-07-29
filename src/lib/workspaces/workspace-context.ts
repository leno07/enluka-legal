import type { Role } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import {
  capabilitiesFor,
  personaHasCapability,
  type WorkspaceCapability,
  type WorkspacePersona,
} from "./workspace-capabilities";
import { isComplianceReady, resolvePersona } from "./workspace-persona-resolver";
import { navigationFor, type WorkspaceNavGroup } from "./workspace-navigation";

/**
 * WorkspaceContext (Milestone 3M).
 *
 * The trusted, server-side answer to "which workspace is this person operating,
 * and what may that workspace offer them". It is derived ONLY from a
 * {@link TenantContext} (itself built from verified authentication), so a persona,
 * role, user id or firm id supplied by the browser can never influence it. Every
 * downstream view model and route still performs its own RBAC / tenant / matter
 * checks; the context simply gives them a consistent, pre-resolved capability set.
 */
export interface WorkspaceContext {
  readonly firmId: string;
  readonly userId: string;
  readonly role: Role;
  readonly persona: WorkspacePersona;
  readonly capabilities: readonly WorkspaceCapability[];
  readonly navigation: readonly WorkspaceNavGroup[];
  readonly complianceReady: boolean;
  /** Whether this workspace holds a capability. */
  has(capability: WorkspaceCapability): boolean;
}

export class WorkspaceAccessError extends Error {
  readonly capability: WorkspaceCapability;
  constructor(capability: WorkspaceCapability) {
    super(`Workspace capability not held: ${capability}`);
    this.name = "WorkspaceAccessError";
    this.capability = capability;
  }
}

/** Build the trusted workspace context for an authenticated tenant. */
export function buildWorkspaceContext(tenant: TenantContext): WorkspaceContext {
  const persona = resolvePersona(tenant.role);
  const complianceReady = isComplianceReady(tenant.role);
  const capabilities = capabilitiesFor(persona);
  return {
    firmId: tenant.firmId,
    userId: tenant.userId,
    role: tenant.role,
    persona,
    capabilities,
    complianceReady,
    navigation: navigationFor(persona, { complianceReady }),
    has: (capability) => personaHasCapability(persona, capability),
  };
}

/**
 * Assert a capability, throwing {@link WorkspaceAccessError} if absent. Use in
 * server code that must fail closed (e.g. a view-model builder) when a persona
 * reaches for something outside its grant. This is defence in depth: it does not
 * replace the RBAC and matter-access checks the underlying services still run.
 */
export function requireCapability(
  context: WorkspaceContext,
  capability: WorkspaceCapability,
): void {
  if (!context.has(capability)) {
    throw new WorkspaceAccessError(capability);
  }
}

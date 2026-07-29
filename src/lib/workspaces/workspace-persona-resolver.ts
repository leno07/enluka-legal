import type { Role } from "@prisma/client";
import type { WorkspacePersona } from "./workspace-capabilities";

/**
 * Persona resolver (Milestone 3M).
 *
 * Maps the trusted, server-verified {@link Role} to a workspace persona. Personas
 * are a PRESENTATION and ORCHESTRATION concept layered on top of the existing role
 * and permission system (s.5); they do NOT introduce a second, parallel authority
 * model, and they are NEVER derived from anything the browser supplies. Callers
 * must pass a role taken from the authenticated TenantContext.
 *
 * Design decisions:
 *  - ADMIN maps to SYSTEM_ADMIN. A system administrator operates the platform and,
 *    by the capability model, does NOT automatically receive confidential matter
 *    content, legal-hold authority, finance operations, compliance decisions or
 *    high-risk AI approval. This closes the "administrator sees everything" gap.
 *  - PARTNER, SUPERVISOR and COLP map to PRACTICE_ADMIN (firm operations), and are
 *    additionally flagged compliance-ready so the future Compliance Workspace
 *    (3N) can be offered to them without any change to this resolver's authority.
 *  - SENIOR_SOLICITOR, SOLICITOR and TRAINEE map to SOLICITOR.
 *  - PARALEGAL maps to PARALEGAL.
 *  - CLIENT maps to CLIENT (portal only).
 *
 * A firm may in future want a dedicated, non-legal platform-administration role or
 * a break-glass elevation; those are deliberately out of scope for 3M (s.5) and
 * would be represented by an approved schema/role change, not by trusting input.
 */

const PRIMARY_PERSONA: Readonly<Record<Role, WorkspacePersona>> = {
  ADMIN: "SYSTEM_ADMIN",
  COLP: "PRACTICE_ADMIN",
  PARTNER: "PRACTICE_ADMIN",
  SUPERVISOR: "PRACTICE_ADMIN",
  SENIOR_SOLICITOR: "SOLICITOR",
  SOLICITOR: "SOLICITOR",
  TRAINEE: "SOLICITOR",
  PARALEGAL: "PARALEGAL",
  CLIENT: "CLIENT",
};

/**
 * Roles that are ready to receive the future Compliance Workspace. This is
 * READINESS only in 3M: it reserves navigation and lets tests assert that a
 * SYSTEM_ADMIN is never among them (s.18). It grants nothing on its own.
 */
const COMPLIANCE_READY_ROLES: ReadonlySet<Role> = new Set<Role>(["COLP", "PARTNER"]);

/** Resolve the primary workspace persona for a trusted role. */
export function resolvePersona(role: Role): WorkspacePersona {
  return PRIMARY_PERSONA[role];
}

/**
 * Whether the role is ready for the future Compliance Workspace. System
 * administrators are deliberately excluded: administrative authority never
 * inherits compliance authority.
 */
export function isComplianceReady(role: Role): boolean {
  return COMPLIANCE_READY_ROLES.has(role) && resolvePersona(role) !== "SYSTEM_ADMIN";
}

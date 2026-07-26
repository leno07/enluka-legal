import type { Role } from "@prisma/client";
import { hasMinRole } from "../roles";
import { checkPermission } from "../permissions";

/**
 * Lifecycle capability helpers (Milestone 2C2B). Built on the EXISTING role
 * hierarchy and RBAC matrix — no parallel permission system. Retention and legal
 * hold are compliance controls, so they require elevated roles; the UI only hides
 * controls, the server always enforces.
 */

/** Edit retention classification / review date / disposition. Solicitor+. */
export function canManageRetention(role: Role): boolean {
  return hasMinRole(role, "SOLICITOR");
}

/** Apply or release a legal hold — a high-privilege compliance action. Supervisor+. */
export function canManageLegalHold(role: Role): boolean {
  return hasMinRole(role, "SUPERVISOR");
}

/** Create a secure external share — sensitive; Solicitor+. */
export function canCreateShare(role: Role): boolean {
  return hasMinRole(role, "SOLICITOR");
}

/** Revoke a secure share. Solicitor+. */
export function canRevokeShare(role: Role): boolean {
  return hasMinRole(role, "SOLICITOR");
}

/** View documents (and therefore version history / retention read). */
export function canReadDocuments(role: Role): boolean {
  return checkPermission(role, "document", "read");
}

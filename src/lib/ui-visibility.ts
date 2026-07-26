import type { Role } from "@prisma/client";
import { hasMinRole } from "./roles";

/**
 * UI-ONLY visibility helpers (Milestone 2A).
 *
 * These decide what to *show* in the interface so users are not offered actions
 * they cannot perform. They are NOT a security boundary: every API route still
 * enforces authentication, RBAC and tenant scoping server-side. Hiding a
 * navigation item never replaces a server-side permission check.
 */
export function canSeeFinance(role: Role): boolean {
  return hasMinRole(role, "SOLICITOR");
}

export function canSeeInsights(role: Role): boolean {
  return hasMinRole(role, "SENIOR_SOLICITOR");
}

export function canSeeControlCentre(role: Role): boolean {
  return role === "ADMIN" || role === "COLP";
}

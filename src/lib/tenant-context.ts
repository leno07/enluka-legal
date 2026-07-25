import type { Role } from "@prisma/client";
import type { AuthUser } from "./auth-middleware";

/**
 * TenantContext (Milestone 1B, Part C).
 *
 * The single, trusted representation of "who is acting and for which firm".
 * It is constructed ONLY from server-verified authentication (an `AuthUser`
 * derived from a verified JWT) — never from request bodies, query strings or
 * form fields. Repository and application-service calls take a TenantContext so
 * the authenticated tenant is always explicit and a caller-provided `firmId`
 * can never override it.
 */
export interface TenantContext {
  firmId: string;
  userId: string;
  role: Role;
}

export class TenantContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantContextError";
  }
}

/** The trusted fields we accept — a subset of the authenticated user. */
type TrustedIdentity = Pick<AuthUser, "id" | "firmId" | "role">;

/**
 * Build a TenantContext from trusted authentication. Fails closed: a missing or
 * empty `firmId` (or `userId`) throws rather than yielding an unscoped context.
 */
export function createTenantContext(user: TrustedIdentity): TenantContext {
  const firmId = typeof user?.firmId === "string" ? user.firmId.trim() : "";
  const userId = typeof user?.id === "string" ? user.id.trim() : "";

  if (!firmId) {
    throw new TenantContextError("TenantContext requires a non-empty firmId");
  }
  if (!userId) {
    throw new TenantContextError("TenantContext requires a non-empty userId");
  }

  return { firmId, userId, role: user.role };
}

/**
 * Non-throwing variant for call sites that prefer to branch on null (e.g. to
 * return a 401/403 response) rather than catch.
 */
export function tryCreateTenantContext(
  user: TrustedIdentity | null | undefined,
): TenantContext | null {
  if (!user) return null;
  try {
    return createTenantContext(user);
  } catch {
    return null;
  }
}

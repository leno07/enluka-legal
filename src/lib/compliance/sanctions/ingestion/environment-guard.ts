/**
 * Live sanctions ingestion environment guard (Milestone 3O, s.3, s.11).
 *
 * Live ingestion of the official UK Sanctions List is doubly gated: the
 * `uk_sanctions_ingestion` feature flag AND this environment guard, which requires
 * a non-production environment, an explicitly configured source, and that source's
 * host on an allow-list over HTTPS. Everything fails closed: any missing or
 * ambiguous condition denies live ingestion. In 3N/3O the fixture pipeline runs
 * without any of this; only LIVE fetch/activation is gated here.
 *
 * Pure given an environment object, so it is exhaustively testable.
 */

export type IngestionGuardCode =
  | "OK"
  | "FLAG_OFF"
  | "PRODUCTION_BLOCKED"
  | "NO_SOURCE_CONFIGURED"
  | "SOURCE_NOT_HTTPS"
  | "SOURCE_NOT_ALLOWED"
  | "NO_ALLOWLIST";

export interface IngestionGuardDecision {
  permitted: boolean;
  code: IngestionGuardCode;
  reason: string;
  /** The validated source host when permitted, else null. */
  sourceHost: string | null;
}

const TRUTHY = new Set(["1", "true", "yes", "on"]);

/** Production is inferred from any standard production marker. Fails safe: unknown => treat as production. */
export function isProductionEnvironment(env: Record<string, string | undefined>): boolean {
  const markers = [env.SANCTIONS_INGESTION_ENV, env.APP_ENV, env.VERCEL_ENV, env.NODE_ENV]
    .map((v) => (v ?? "").trim().toLowerCase())
    .filter((v) => v.length > 0);
  if (markers.length === 0) return true; // no environment declared => treat as production (fail safe)
  // Any explicit "production" marker blocks; otherwise it must be an explicit non-prod value.
  if (markers.some((m) => m === "production" || m === "prod")) return true;
  const nonProd = new Set(["staging", "stage", "development", "dev", "test", "preview", "local"]);
  return !markers.every((m) => nonProd.has(m));
}

function parseAllowlist(env: Record<string, string | undefined>): string[] {
  return (env.SANCTIONS_SOURCE_ALLOWLIST ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h.length > 0);
}

/** Whether a URL's host is on the allow-list and served over HTTPS. */
export function isSourceUrlAllowed(url: string, allowlist: readonly string[]): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return allowlist.includes(parsed.host.toLowerCase());
}

/**
 * A redirect target must independently satisfy the same allow-list and HTTPS rule.
 * Redirects to untrusted hosts are refused (s.3).
 */
export function isRedirectTargetAllowed(location: string, allowlist: readonly string[]): boolean {
  return isSourceUrlAllowed(location, allowlist);
}

export function evaluateLiveIngestionGuard(env: Record<string, string | undefined>): IngestionGuardDecision {
  if (!TRUTHY.has((env.FEATURE_UK_SANCTIONS_INGESTION ?? "").trim().toLowerCase())) {
    return { permitted: false, code: "FLAG_OFF", reason: "Live sanctions ingestion is disabled.", sourceHost: null };
  }
  if (isProductionEnvironment(env)) {
    return { permitted: false, code: "PRODUCTION_BLOCKED", reason: "Live ingestion is not permitted in production.", sourceHost: null };
  }
  const url = (env.SANCTIONS_SOURCE_URL ?? "").trim();
  if (!url) {
    return { permitted: false, code: "NO_SOURCE_CONFIGURED", reason: "No sanctions source URL is configured.", sourceHost: null };
  }
  const allowlist = parseAllowlist(env);
  if (allowlist.length === 0) {
    return { permitted: false, code: "NO_ALLOWLIST", reason: "No sanctions source allow-list is configured.", sourceHost: null };
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { permitted: false, code: "SOURCE_NOT_ALLOWED", reason: "The sanctions source URL is malformed.", sourceHost: null };
  }
  if (parsed.protocol !== "https:") {
    return { permitted: false, code: "SOURCE_NOT_HTTPS", reason: "The sanctions source must be served over HTTPS.", sourceHost: null };
  }
  if (!allowlist.includes(parsed.host.toLowerCase())) {
    return { permitted: false, code: "SOURCE_NOT_ALLOWED", reason: "The sanctions source host is not on the allow-list.", sourceHost: null };
  }
  return { permitted: true, code: "OK", reason: "Live ingestion is permitted in this non-production environment.", sourceHost: parsed.host.toLowerCase() };
}

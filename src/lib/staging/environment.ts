/**
 * Environment classification + staging safety guard (Milestone 2D, Part A).
 *
 * Destructive-ish staging operations (migrations, backfills, seed) must NEVER run
 * against production. This guard fails closed: it requires an explicit staging
 * marker AND an explicit opt-in, refuses when the environment or a DB/host looks
 * like production, and NEVER trusts `NODE_ENV` alone. It reads only env vars; it
 * connects to nothing and logs no secrets.
 */

export type DeploymentEnvironment = "development" | "staging" | "production" | "unknown";

export interface EnvSource {
  ENLUKA_ENVIRONMENT?: string;
  NODE_ENV?: string;
  ALLOW_STAGING_MIGRATIONS?: string;
  DATABASE_URL?: string;
  REDIS_URL?: string;
  S3_ENDPOINT?: string;
  /** Comma-separated host/identifier fragments known to be production. */
  PRODUCTION_HOST_DENYLIST?: string;
  /** Comma-separated host/identifier fragments known to be the demo environment. */
  DEMO_HOST_DENYLIST?: string;
}

/**
 * Default fragments that always indicate a NON-staging (production or demo)
 * environment regardless of config. The specific Neon endpoint fragments are the
 * known demo (`ep-morning-bread`) and production (`ep-shy-bonus`) databases, hard
 * denied so a staging operation can never target them even if misconfigured
 * (Milestone 3Q-R1, s.5). `live` also covers common production hosts.
 */
const DEFAULT_PROD_MARKERS = ["prod", "production", "live", "ep-shy-bonus", "ep-morning-bread"];

function truthy(value: string | undefined): boolean {
  if (!value) return false;
  return ["true", "1", "yes", "on"].includes(value.trim().toLowerCase());
}

/**
 * Classify the deployment environment. `ENLUKA_ENVIRONMENT` is authoritative; we
 * fall back to `NODE_ENV` only to distinguish development, never to authorise a
 * staging operation.
 */
export function resolveEnvironment(env: EnvSource = process.env): DeploymentEnvironment {
  const explicit = env.ENLUKA_ENVIRONMENT?.trim().toLowerCase();
  if (explicit === "staging") return "staging";
  if (explicit === "production") return "production";
  if (explicit === "development") return "development";
  // No explicit marker: only development can be inferred; everything else is unknown.
  if (env.NODE_ENV?.trim().toLowerCase() === "development") return "development";
  if (env.NODE_ENV?.trim().toLowerCase() === "production") return "production";
  return "unknown";
}

/** Deny markers = defaults + any configured production/demo denylist fragments. */
function productionMarkers(env: EnvSource): string[] {
  const split = (v: string | undefined) =>
    (v ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return [...DEFAULT_PROD_MARKERS, ...split(env.PRODUCTION_HOST_DENYLIST), ...split(env.DEMO_HOST_DENYLIST)];
}

/** Extract a host fragment from a connection URL without exposing credentials. */
export function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    // Non-URL DSN — fall back to a credential-free lowercase scan.
    return url.replace(/\/\/[^@]*@/, "//").toLowerCase();
  }
}

/**
 * A masked host identifier safe to print in a report or log (keeps the first few
 * characters, masks the rest). Never exposes credentials or full hostnames.
 */
export function maskedHost(url: string | undefined): string {
  const host = hostOf(url);
  if (!host) return "(none)";
  const head = host.slice(0, 4);
  return `${head}${"*".repeat(Math.max(3, host.length - 4))}`;
}

/**
 * A secret-free description of the resolved environment and masked service
 * identifiers, for a staging-health report. Reads only env vars.
 */
export function describeEnvironment(env: EnvSource = process.env): {
  environment: DeploymentEnvironment;
  database: string;
  redis: string;
  storage: string;
} {
  return {
    environment: resolveEnvironment(env),
    database: maskedHost(env.DATABASE_URL),
    redis: maskedHost(env.REDIS_URL),
    storage: maskedHost(env.S3_ENDPOINT),
  };
}

export interface GuardResult {
  ok: boolean;
  environment: DeploymentEnvironment;
  reasons: string[];
}

/**
 * Decide whether a staging-only operation may run. Fails closed. Never throws;
 * returns a structured result so callers can print reasons (no secrets).
 */
export function evaluateStagingGuard(env: EnvSource = process.env): GuardResult {
  const environment = resolveEnvironment(env);
  const reasons: string[] = [];

  if (environment === "production") {
    reasons.push("environment resolves to production");
  }
  if (environment !== "staging") {
    reasons.push("ENLUKA_ENVIRONMENT is not 'staging'");
  }
  if (!truthy(env.ALLOW_STAGING_MIGRATIONS)) {
    reasons.push("ALLOW_STAGING_MIGRATIONS is not enabled");
  }

  const markers = productionMarkers(env);
  const dbHost = hostOf(env.DATABASE_URL);
  const redisHost = hostOf(env.REDIS_URL);
  const s3Host = hostOf(env.S3_ENDPOINT);
  for (const [label, host] of [["database", dbHost], ["redis", redisHost], ["storage", s3Host]] as const) {
    if (host && markers.some((m) => host.includes(m))) {
      reasons.push(`${label} host matches a production marker`);
    }
  }

  return { ok: reasons.length === 0 && environment === "staging", environment, reasons };
}

export class StagingGuardError extends Error {
  constructor(public readonly result: GuardResult) {
    super(
      `Refusing staging operation — ${result.reasons.join("; ") || "guard not satisfied"} ` +
        `(environment: ${result.environment}). No secrets are shown.`,
    );
    this.name = "StagingGuardError";
  }
}

/** Throwing variant for CLI scripts. Prints nothing itself; the message is safe. */
export function assertStagingSafe(env: EnvSource = process.env): GuardResult {
  const result = evaluateStagingGuard(env);
  if (!result.ok) throw new StagingGuardError(result);
  return result;
}

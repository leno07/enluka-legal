/**
 * Database-script guard (Milestone 3Q-R2B secret remediation).
 *
 * Utility scripts that connect to a database MUST NOT hardcode credentials and
 * MUST fail closed. This guard reads only environment variables, classifies the
 * target environment, and refuses to run a destructive script unless the explicit
 * safeguards are present. Production requires additional, deliberate confirmation.
 *
 * It NEVER prints, returns or throws a database URL, username, password or host in
 * clear. The only thing it exposes is a MASKED description (masked host + database
 * name + environment). The pure functions take `env`/`argv` so they are testable
 * without touching process state or making any connection.
 */

const TRUTHY = new Set(["1", "true", "yes", "on"]);

function truthy(value) {
  return typeof value === "string" && TRUTHY.has(value.trim().toLowerCase());
}

/** Host/identifier fragments that always indicate a NON-staging environment. */
const PRODUCTION_MARKERS = ["prod", "production", "live", "ep-shy-bonus"];
const DEMO_MARKERS = ["demo", "ep-morning-bread"];

/** Extract only the host from a DSN, discarding any credentials. Never returns user:pass. */
export function hostOf(databaseUrl) {
  if (!databaseUrl || typeof databaseUrl !== "string") return "";
  try {
    return new URL(databaseUrl).host.toLowerCase();
  } catch {
    // Non-URL DSN: strip a `//user:pass@` section before lowercasing.
    return databaseUrl.replace(/\/\/[^@]*@/, "//").toLowerCase();
  }
}

/** Database name from a DSN (path without the leading slash), or "(unknown)". */
function databaseNameOf(databaseUrl) {
  try {
    const path = new URL(databaseUrl).pathname.replace(/^\//, "").split("?")[0];
    return path || "(unknown)";
  } catch {
    return "(unknown)";
  }
}

/** A masked host: keep the first few characters, mask the rest. No credentials. */
export function maskedHost(databaseUrl) {
  const host = hostOf(databaseUrl);
  if (!host) return "(none)";
  const head = host.slice(0, 4);
  return `${head}${"*".repeat(Math.max(3, host.length - 4))}`;
}

/**
 * Classify the target environment. `ENLUKA_ENVIRONMENT` is authoritative; the DB
 * host is used only to UPGRADE the classification to production when a production
 * marker is present (fail-safe: a mislabelled staging pointing at production is
 * treated as production). NODE_ENV is never the sole control. Unknown fails closed.
 */
export function classifyEnvironment(env, databaseUrl) {
  const host = hostOf(databaseUrl ?? env.DATABASE_URL);
  const hostIsProd = PRODUCTION_MARKERS.some((m) => host.includes(m));
  const hostIsDemo = DEMO_MARKERS.some((m) => host.includes(m));

  const explicit = (env.ENLUKA_ENVIRONMENT ?? "").trim().toLowerCase();
  let environment;
  if (explicit === "production") environment = "production";
  else if (explicit === "staging") environment = "staging";
  else if (explicit === "development") environment = "development";
  else if (explicit === "demo") environment = "demo";
  else environment = "unknown";

  // Fail-safe upgrade: a production/demo host overrides a softer/absent label.
  if (hostIsProd) environment = "production";
  else if (hostIsDemo && environment === "unknown") environment = "demo";

  return environment;
}

/** A secret-free description safe to print in a log. */
export function maskedDatabaseDescription(env, databaseUrl) {
  const url = databaseUrl ?? env.DATABASE_URL;
  return {
    environment: classifyEnvironment(env, url),
    host: maskedHost(url),
    database: databaseNameOf(url),
  };
}

/**
 * Decide whether a destructive database script may run. Fails closed. Returns a
 * structured result with a stable code and a SECRET-FREE reason; it never includes
 * a URL, host, username or password.
 */
export function evaluateDatabaseScriptGuard(env = {}, argv = []) {
  if (!env.DATABASE_URL || String(env.DATABASE_URL).trim() === "") {
    return { allowed: false, code: "NO_DATABASE_URL", reason: "DATABASE_URL is not set." };
  }

  const environment = classifyEnvironment(env);
  const description = maskedDatabaseDescription(env);

  if (environment === "unknown") {
    return { allowed: false, code: "UNKNOWN_ENVIRONMENT", reason: "ENLUKA_ENVIRONMENT is not a recognised environment (development/demo/staging/production).", description };
  }
  if (!truthy(env.ALLOW_DATABASE_SCRIPT_EXECUTION)) {
    return { allowed: false, code: "EXECUTION_NOT_ALLOWED", reason: "ALLOW_DATABASE_SCRIPT_EXECUTION is not enabled.", description };
  }

  if (environment === "production") {
    if (!truthy(env.ALLOW_PRODUCTION_DATABASE_SCRIPT_EXECUTION)) {
      return { allowed: false, code: "PRODUCTION_NOT_AUTHORISED", reason: "Production requires ALLOW_PRODUCTION_DATABASE_SCRIPT_EXECUTION=true.", description };
    }
    if (!argv.includes("--confirm-production")) {
      return { allowed: false, code: "PRODUCTION_CONFIRMATION_MISSING", reason: "Production requires the --confirm-production argument.", description };
    }
  }

  return { allowed: true, code: "OK", reason: `Permitted for the ${environment} environment.`, description };
}

export class DatabaseScriptGuardError extends Error {
  constructor(result) {
    // The message NEVER contains a URL/host/credential — only the code and reason.
    super(`Refusing database script — ${result.code}: ${result.reason} (No credentials are shown.)`);
    this.name = "DatabaseScriptGuardError";
    this.code = result.code;
  }
}

/**
 * Wrapper for scripts: reads process.env + process.argv, enforces the guard, prints
 * only the masked description, and returns the (validated) DATABASE_URL for the
 * caller to use. Throws a secret-free error otherwise. No hardcoded fallback URL.
 */
export function requireGuardedDatabaseUrl() {
  const result = evaluateDatabaseScriptGuard(process.env, process.argv.slice(2));
  if (!result.allowed) {
    throw new DatabaseScriptGuardError(result);
  }
  const d = result.description;
  console.log(`Database script authorised — environment=${d.environment}, host=${d.host}, database=${d.database}`);
  return process.env.DATABASE_URL;
}

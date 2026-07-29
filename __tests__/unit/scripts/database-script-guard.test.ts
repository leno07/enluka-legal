import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  evaluateDatabaseScriptGuard,
  classifyEnvironment,
  maskedHost,
  maskedDatabaseDescription,
  DatabaseScriptGuardError,
} from "../../../scripts/lib/database-script-guard.mjs";

/**
 * Database-script guard tests (Milestone 3Q-R2B). FAKE connection strings only; no
 * real database connection is made. Also asserts the two utility scripts contain
 * no hardcoded credential.
 */
const STAGING = "postgresql://u:fake-pass@db-staging.example:5432/enluka_staging?sslmode=require";
const PROD = "postgresql://u:fake-pass@ep-shy-bonus-abt8o0ui-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require";

describe("environment classification", () => {
  it("uses ENLUKA_ENVIRONMENT and upgrades to production on a production host", () => {
    expect(classifyEnvironment({ ENLUKA_ENVIRONMENT: "staging", DATABASE_URL: STAGING })).toBe("staging");
    // A production Neon host overrides a softer label (fail-safe).
    expect(classifyEnvironment({ ENLUKA_ENVIRONMENT: "staging", DATABASE_URL: PROD })).toBe("production");
    expect(classifyEnvironment({ DATABASE_URL: STAGING })).toBe("unknown");
  });
});

describe("masking (never exposes credentials)", () => {
  it("masks the host and never returns the password", () => {
    const masked = maskedHost(PROD);
    expect(masked).not.toContain("fake-pass");
    expect(masked).not.toContain("shy-bonus");
    const d = maskedDatabaseDescription({ ENLUKA_ENVIRONMENT: "production", DATABASE_URL: PROD });
    expect(JSON.stringify(d)).not.toContain("fake-pass");
  });
});

describe("guard decisions (fail closed)", () => {
  it("refuses when DATABASE_URL is missing", () => {
    expect(evaluateDatabaseScriptGuard({}, []).code).toBe("NO_DATABASE_URL");
  });

  it("refuses when ENLUKA_ENVIRONMENT is missing / unknown", () => {
    expect(evaluateDatabaseScriptGuard({ DATABASE_URL: STAGING, ALLOW_DATABASE_SCRIPT_EXECUTION: "true" }, []).code).toBe("UNKNOWN_ENVIRONMENT");
  });

  it("refuses when the execution flag is missing", () => {
    expect(evaluateDatabaseScriptGuard({ DATABASE_URL: STAGING, ENLUKA_ENVIRONMENT: "staging" }, []).code).toBe("EXECUTION_NOT_ALLOWED");
  });

  it("permits an approved staging execution", () => {
    const r = evaluateDatabaseScriptGuard({ DATABASE_URL: STAGING, ENLUKA_ENVIRONMENT: "staging", ALLOW_DATABASE_SCRIPT_EXECUTION: "true" }, []);
    expect(r.allowed).toBe(true);
    expect(r.code).toBe("OK");
  });

  it("refuses production without the production authorisation flag", () => {
    const r = evaluateDatabaseScriptGuard({ DATABASE_URL: PROD, ENLUKA_ENVIRONMENT: "production", ALLOW_DATABASE_SCRIPT_EXECUTION: "true" }, ["--confirm-production"]);
    expect(r.code).toBe("PRODUCTION_NOT_AUTHORISED");
  });

  it("refuses production without the --confirm-production argument", () => {
    const r = evaluateDatabaseScriptGuard(
      { DATABASE_URL: PROD, ENLUKA_ENVIRONMENT: "production", ALLOW_DATABASE_SCRIPT_EXECUTION: "true", ALLOW_PRODUCTION_DATABASE_SCRIPT_EXECUTION: "true" },
      [],
    );
    expect(r.code).toBe("PRODUCTION_CONFIRMATION_MISSING");
  });

  it("permits an approved production execution with all safeguards", () => {
    const r = evaluateDatabaseScriptGuard(
      { DATABASE_URL: PROD, ENLUKA_ENVIRONMENT: "production", ALLOW_DATABASE_SCRIPT_EXECUTION: "true", ALLOW_PRODUCTION_DATABASE_SCRIPT_EXECUTION: "true" },
      ["--confirm-production"],
    );
    expect(r.allowed).toBe(true);
  });

  it("never includes a credential or connection string in the result or error", () => {
    const r = evaluateDatabaseScriptGuard({ DATABASE_URL: PROD, ENLUKA_ENVIRONMENT: "production", ALLOW_DATABASE_SCRIPT_EXECUTION: "true" }, []);
    expect(JSON.stringify(r)).not.toContain("fake-pass");
    expect(JSON.stringify(r)).not.toContain("postgresql://");
    const err = new DatabaseScriptGuardError(r);
    expect(err.message).not.toContain("fake-pass");
    expect(err.message).not.toContain("postgresql://");
  });
});

describe("utility scripts contain no hardcoded credential", () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  it.each(["scripts/seed-neon.mjs", "scripts/migrate-key-dates.mjs"])("%s has no Neon host or database password", (path) => {
    const src = read(path);
    expect(src).not.toMatch(/ep-shy-bonus|ep-morning-bread/);
    expect(src).not.toMatch(/npg_[A-Za-z0-9]+/);
    expect(src).not.toMatch(/neondb_owner/);
    expect(src).not.toMatch(/postgres(ql)?:\/\/[^\s"']+:[^\s"'@]+@/);
    expect(src).toContain("requireGuardedDatabaseUrl");
  });
});

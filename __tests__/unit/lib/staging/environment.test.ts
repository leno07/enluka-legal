import { describe, it, expect } from "vitest";
import {
  resolveEnvironment,
  evaluateStagingGuard,
  assertStagingSafe,
  StagingGuardError,
  hostOf,
  maskedHost,
  describeEnvironment,
  type EnvSource,
} from "@/lib/staging/environment";

const staging: EnvSource = {
  ENLUKA_ENVIRONMENT: "staging",
  ALLOW_STAGING_MIGRATIONS: "true",
  DATABASE_URL: "postgresql://u:p@db-staging.example:5432/enluka_staging",
  REDIS_URL: "rediss://x@redis-staging.example:6379",
  S3_ENDPOINT: "https://s3.staging.example",
};

describe("resolveEnvironment", () => {
  it("treats ENLUKA_ENVIRONMENT as authoritative", () => {
    expect(resolveEnvironment({ ENLUKA_ENVIRONMENT: "staging" })).toBe("staging");
    expect(resolveEnvironment({ ENLUKA_ENVIRONMENT: "production" })).toBe("production");
  });

  it("never infers staging from NODE_ENV alone", () => {
    expect(resolveEnvironment({ NODE_ENV: "production" })).toBe("production");
    expect(resolveEnvironment({ NODE_ENV: "test" })).toBe("unknown");
    expect(resolveEnvironment({})).toBe("unknown");
  });
});

describe("hostOf", () => {
  it("extracts a host without exposing credentials", () => {
    expect(hostOf("postgresql://user:secret@db.example:5432/x")).toBe("db.example:5432");
    expect(hostOf("postgresql://user:secret@db.example:5432/x")).not.toContain("secret");
  });
});

describe("evaluateStagingGuard", () => {
  it("passes only for an explicitly-confirmed staging environment", () => {
    const r = evaluateStagingGuard(staging);
    expect(r.ok).toBe(true);
    expect(r.environment).toBe("staging");
    expect(r.reasons).toHaveLength(0);
  });

  it("fails closed when the opt-in is missing", () => {
    const r = evaluateStagingGuard({ ...staging, ALLOW_STAGING_MIGRATIONS: undefined });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/ALLOW_STAGING_MIGRATIONS/);
  });

  it("refuses when the environment is production", () => {
    const r = evaluateStagingGuard({ ...staging, ENLUKA_ENVIRONMENT: "production" });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/production/);
  });

  it("refuses when a database host matches a production marker", () => {
    const r = evaluateStagingGuard({ ...staging, DATABASE_URL: "postgresql://u:p@db-production.example:5432/live" });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/database host matches a production marker/);
  });

  it("honours a configured production denylist fragment", () => {
    const r = evaluateStagingGuard({
      ...staging,
      DATABASE_URL: "postgresql://u:p@neon-orgb79fb05e.example:5432/x",
      PRODUCTION_HOST_DENYLIST: "orgb79fb05e",
    });
    expect(r.ok).toBe(false);
  });

  it("refuses an unknown environment (no explicit marker)", () => {
    const r = evaluateStagingGuard({ ALLOW_STAGING_MIGRATIONS: "true" });
    expect(r.ok).toBe(false);
    expect(r.environment).toBe("unknown");
  });

  it("hard-denies the known production Neon endpoint even when labelled staging", () => {
    const r = evaluateStagingGuard({ ...staging, DATABASE_URL: "postgresql://u:p@ep-shy-bonus.eu.aws.neon.tech:5432/db" });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(" ")).toMatch(/database host matches a production marker/);
  });

  it("hard-denies the known demo Neon endpoint even when labelled staging", () => {
    const r = evaluateStagingGuard({ ...staging, DATABASE_URL: "postgresql://u:p@ep-morning-bread.eu.aws.neon.tech:5432/db" });
    expect(r.ok).toBe(false);
  });

  it("honours a configured demo denylist fragment", () => {
    const r = evaluateStagingGuard({ ...staging, REDIS_URL: "rediss://x@demo-redis.example:6379", DEMO_HOST_DENYLIST: "demo-redis" });
    expect(r.ok).toBe(false);
  });
});

describe("masked identifiers", () => {
  it("masks a host without exposing it or any credential", () => {
    const masked = maskedHost("postgresql://user:secret@db-staging.example:5432/x");
    expect(masked).not.toContain("secret");
    expect(masked).not.toContain("staging.example");
    expect(masked.startsWith("db-s")).toBe(true);
    expect(maskedHost(undefined)).toBe("(none)");
  });

  it("describes the environment with masked service identifiers only", () => {
    const d = describeEnvironment(staging);
    expect(d.environment).toBe("staging");
    expect(d.database).not.toContain("staging.example");
    expect(d.redis).not.toContain("staging.example");
  });
});

describe("assertStagingSafe", () => {
  it("returns the result when safe", () => {
    expect(assertStagingSafe(staging).ok).toBe(true);
  });

  it("throws a StagingGuardError with a secret-free message otherwise", () => {
    try {
      assertStagingSafe({ ...staging, ENLUKA_ENVIRONMENT: "production" });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(StagingGuardError);
      expect((err as Error).message).not.toContain("db-staging.example");
      expect((err as Error).message).toMatch(/Refusing staging operation/);
    }
  });
});

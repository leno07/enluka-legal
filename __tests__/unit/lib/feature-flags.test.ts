import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isFeatureEnabled,
  getClientSafeFlags,
  listFeatureFlagKeys,
  parseBooleanEnv,
  registerFeatureFlagProvider,
  __resetFeatureFlagProviders,
  isDocumentVersioningEnabled,
  isDocumentSecureSharingEnabled,
  type FeatureFlagKey,
} from "@/lib/feature-flags";

// Environment variables backing the flags we manipulate. Snapshot + restore so
// no test leaks state into another (or into the wider runner).
const ENV_KEYS = [
  "FEATURE_NEW_APP_SHELL",
  "FEATURE_MATTER_PULSE",
  "FEATURE_WORK_QUEUE_V2",
  "FEATURE_MATTER_COMMAND_CENTRE",
  "FEATURE_CLIENT_360",
  "FEATURE_DOCUMENT_WORKSPACE_V2",
  "FEATURE_DOCUMENT_VERSIONING",
  "FEATURE_DOCUMENT_SECURE_SHARING",
  "FEATURE_ASYNC_BUNDLE",
  "FEATURE_DEADLINE_INTELLIGENCE",
  "FEATURE_MOBILE_API_V1",
  "FEATURE_RELATIONSHIP_STUDIO",
  "FEATURE_PRIVATE_MATTER_AI",
];

let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = {};
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  __resetFeatureFlagProviders();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  __resetFeatureFlagProviders();
});

describe("parseBooleanEnv", () => {
  it("recognises true/1/yes/on (case-insensitive, trimmed)", () => {
    for (const v of ["true", "TRUE", "1", "yes", "on", " On ", "\tYES\n"]) {
      expect(parseBooleanEnv(v)).toBe(true);
    }
  });

  it("treats everything else as false", () => {
    for (const v of ["false", "0", "no", "off", "", "enabled", "2", "maybe"]) {
      expect(parseBooleanEnv(v)).toBe(false);
    }
    expect(parseBooleanEnv(undefined)).toBe(false);
    expect(parseBooleanEnv(null)).toBe(false);
  });
});

describe("isFeatureEnabled — env parsing", () => {
  it("returns true only for recognised truthy env values", () => {
    process.env.FEATURE_NEW_APP_SHELL = "on";
    expect(isFeatureEnabled("new_app_shell")).toBe(true);
    process.env.FEATURE_NEW_APP_SHELL = "false";
    expect(isFeatureEnabled("new_app_shell")).toBe(false);
    process.env.FEATURE_NEW_APP_SHELL = "banana";
    expect(isFeatureEnabled("new_app_shell")).toBe(false);
  });

  it("defaults to disabled when the env var is missing", () => {
    expect(process.env.FEATURE_ASYNC_BUNDLE).toBeUndefined();
    expect(isFeatureEnabled("async_bundle")).toBe(false);
  });
});

describe("isFeatureEnabled — safety", () => {
  it("defaults every new capability to OFF with no env set", () => {
    for (const key of listFeatureFlagKeys()) {
      expect(isFeatureEnabled(key)).toBe(false);
    }
  });

  it("fails safe for an unknown flag", () => {
    expect(isFeatureEnabled("no_such_flag" as FeatureFlagKey)).toBe(false);
    expect(isFeatureEnabled("" as FeatureFlagKey)).toBe(false);
  });

  it("defaults the new 2B flags OFF and parses their env values", () => {
    expect(isFeatureEnabled("work_queue_v2")).toBe(false);
    expect(isFeatureEnabled("matter_command_centre")).toBe(false);
    process.env.FEATURE_WORK_QUEUE_V2 = "on";
    process.env.FEATURE_MATTER_COMMAND_CENTRE = "1";
    expect(isFeatureEnabled("work_queue_v2")).toBe(true);
    expect(isFeatureEnabled("matter_command_centre")).toBe(true);
  });

  it("keeps the 2B flags independently controllable", () => {
    process.env.FEATURE_WORK_QUEUE_V2 = "on";
    expect(isFeatureEnabled("work_queue_v2")).toBe(true);
    expect(isFeatureEnabled("matter_command_centre")).toBe(false);
  });

  it("defaults client_360 OFF and parses its env value", () => {
    expect(isFeatureEnabled("client_360")).toBe(false);
    process.env.FEATURE_CLIENT_360 = "yes";
    expect(isFeatureEnabled("client_360")).toBe(true);
  });

  it("defaults document_workspace_v2 OFF and parses its env value", () => {
    expect(isFeatureEnabled("document_workspace_v2")).toBe(false);
    process.env.FEATURE_DOCUMENT_WORKSPACE_V2 = "on";
    expect(isFeatureEnabled("document_workspace_v2")).toBe(true);
    // Independent of client_360.
    expect(isFeatureEnabled("client_360")).toBe(false);
  });
});

describe("2C2B lifecycle flags (versioning + secure sharing)", () => {
  const enableParents = () => {
    process.env.FEATURE_NEW_APP_SHELL = "on";
    process.env.FEATURE_DOCUMENT_WORKSPACE_V2 = "on";
  };

  it("defaults both new flags OFF and parses their env values", () => {
    expect(isFeatureEnabled("document_versioning")).toBe(false);
    expect(isFeatureEnabled("document_secure_sharing")).toBe(false);
    process.env.FEATURE_DOCUMENT_VERSIONING = "on";
    process.env.FEATURE_DOCUMENT_SECURE_SHARING = "1";
    expect(isFeatureEnabled("document_versioning")).toBe(true);
    expect(isFeatureEnabled("document_secure_sharing")).toBe(true);
  });

  it("requires BOTH new_app_shell AND document_workspace_v2 for versioning", () => {
    process.env.FEATURE_DOCUMENT_VERSIONING = "on";
    // Parents off → composed capability stays off.
    expect(isDocumentVersioningEnabled()).toBe(false);
    process.env.FEATURE_NEW_APP_SHELL = "on";
    expect(isDocumentVersioningEnabled()).toBe(false); // workspace still off
    process.env.FEATURE_DOCUMENT_WORKSPACE_V2 = "on";
    expect(isDocumentVersioningEnabled()).toBe(true);
  });

  it("requires BOTH parents for secure sharing", () => {
    process.env.FEATURE_DOCUMENT_SECURE_SHARING = "on";
    expect(isDocumentSecureSharingEnabled()).toBe(false);
    enableParents();
    expect(isDocumentSecureSharingEnabled()).toBe(true);
  });

  it("keeps versioning and secure sharing independently controllable", () => {
    enableParents();
    process.env.FEATURE_DOCUMENT_VERSIONING = "on";
    expect(isDocumentVersioningEnabled()).toBe(true);
    expect(isDocumentSecureSharingEnabled()).toBe(false);
  });

  it("with parents off, both composed capabilities preserve the 2C2A experience (off)", () => {
    process.env.FEATURE_DOCUMENT_VERSIONING = "on";
    process.env.FEATURE_DOCUMENT_SECURE_SHARING = "on";
    expect(isDocumentVersioningEnabled()).toBe(false);
    expect(isDocumentSecureSharingEnabled()).toBe(false);
  });

  it("exposes both flags in the client-safe representation (booleans only)", () => {
    const safe = getClientSafeFlags();
    expect(safe.document_versioning).toBe(false);
    expect(safe.document_secure_sharing).toBe(false);
    expect(typeof safe.document_versioning).toBe("boolean");
  });
});

describe("feature-flag providers (future per-firm DB)", () => {
  it("a registered provider takes precedence over env and default", () => {
    process.env.FEATURE_ASYNC_BUNDLE = "off"; // env says off
    registerFeatureFlagProvider({
      name: "test-firm-provider",
      resolve: (flag) => (flag === "async_bundle" ? true : undefined),
    });
    expect(isFeatureEnabled("async_bundle", { firmId: "firm-a" })).toBe(true);
  });

  it("falls through to env/default when the provider returns undefined", () => {
    registerFeatureFlagProvider({ name: "noop", resolve: () => undefined });
    process.env.FEATURE_MATTER_PULSE = "yes";
    expect(isFeatureEnabled("matter_pulse")).toBe(true);
    expect(isFeatureEnabled("async_bundle")).toBe(false);
  });
});

describe("getClientSafeFlags — no leakage", () => {
  it("exposes only allow-listed client-safe flags as booleans", () => {
    process.env.FEATURE_NEW_APP_SHELL = "true";
    process.env.FEATURE_ASYNC_BUNDLE = "true"; // server-only, must not appear
    const safe = getClientSafeFlags();
    expect(safe.new_app_shell).toBe(true);
    expect(safe.matter_pulse).toBe(false);
    // Server-only capabilities are never in the client-safe representation.
    expect("async_bundle" in safe).toBe(false);
    expect("mobile_api_v1" in safe).toBe(false);
    // Private Matter AI capability flags ARE client-safe: they gate UI and expose
    // only product-capability booleans (never env var names, secrets or config).
    expect("private_matter_ai" in safe).toBe(true);
    expect("ai_launchpad" in safe).toBe(true);
  });

  it("returns only boolean values and never env var names or secrets", () => {
    process.env.FEATURE_NEW_APP_SHELL = "true";
    const safe = getClientSafeFlags();
    for (const [key, value] of Object.entries(safe)) {
      expect(typeof value).toBe("boolean");
      expect(key.startsWith("FEATURE_")).toBe(false);
    }
    const serialised = JSON.stringify(safe);
    expect(serialised).not.toContain("FEATURE_");
    expect(serialised).not.toContain("envVar");
  });
});

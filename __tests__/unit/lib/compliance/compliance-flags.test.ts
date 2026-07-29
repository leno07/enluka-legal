import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isFeatureEnabled,
  getClientSafeFlags,
  __resetFeatureFlagProviders,
  type FeatureFlagKey,
} from "@/lib/feature-flags";

/**
 * Milestone 3N compliance feature-flag dependency tests (s.2).
 *
 * All default OFF. The compliance workspace requires role_workspaces_v2 (and thus
 * new_app_shell); onboarding and sanctions require the compliance workspace; the
 * LIVE-provider flags require their onboarding/sanctions parent and stay OFF in 3N.
 * The live-provider flags are NOT client-safe.
 */
const ENV: Partial<Record<FeatureFlagKey, string>> = {
  new_app_shell: "FEATURE_NEW_APP_SHELL",
  role_workspaces_v2: "FEATURE_ROLE_WORKSPACES_V2",
  compliance_workspace_v2: "FEATURE_COMPLIANCE_WORKSPACE_V2",
  client_onboarding_v2: "FEATURE_CLIENT_ONBOARDING_V2",
  uk_sanctions_screening: "FEATURE_UK_SANCTIONS_SCREENING",
  sanctions_ongoing_monitoring: "FEATURE_SANCTIONS_ONGOING_MONITORING",
  aml_provider_integration: "FEATURE_AML_PROVIDER_INTEGRATION",
  infotrack_ecos_integration: "FEATURE_INFOTRACK_ECOS_INTEGRATION",
};

const COMPLIANCE_FLAGS: FeatureFlagKey[] = [
  "compliance_workspace_v2",
  "client_onboarding_v2",
  "uk_sanctions_screening",
  "sanctions_ongoing_monitoring",
  "aml_provider_integration",
  "infotrack_ecos_integration",
];

const LIVE_PROVIDER_FLAGS: FeatureFlagKey[] = [
  "uk_sanctions_screening",
  "sanctions_ongoing_monitoring",
  "aml_provider_integration",
  "infotrack_ecos_integration",
];

describe("Milestone 3N compliance feature flags", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    __resetFeatureFlagProviders();
    for (const envVar of Object.values(ENV)) saved[envVar!] = process.env[envVar!];
    for (const envVar of Object.values(ENV)) delete process.env[envVar!];
  });
  afterEach(() => {
    for (const envVar of Object.values(ENV)) {
      if (saved[envVar!] === undefined) delete process.env[envVar!];
      else process.env[envVar!] = saved[envVar!];
    }
  });

  const on = (...keys: FeatureFlagKey[]) => keys.forEach((k) => (process.env[ENV[k]!] = "true"));

  it("every compliance flag defaults OFF", () => {
    for (const flag of COMPLIANCE_FLAGS) expect(isFeatureEnabled(flag)).toBe(false);
  });

  it("compliance_workspace_v2 stays OFF without the workspace shell chain", () => {
    on("compliance_workspace_v2");
    expect(isFeatureEnabled("compliance_workspace_v2")).toBe(false);
    on("new_app_shell", "role_workspaces_v2");
    expect(isFeatureEnabled("compliance_workspace_v2")).toBe(true);
  });

  it.each(["client_onboarding_v2", "uk_sanctions_screening"] as const)(
    "%s requires the compliance workspace",
    (flag) => {
      on("new_app_shell", "role_workspaces_v2", flag);
      expect(isFeatureEnabled(flag)).toBe(false);
      on("compliance_workspace_v2");
      expect(isFeatureEnabled(flag)).toBe(true);
    },
  );

  it("sanctions_ongoing_monitoring requires uk_sanctions_screening", () => {
    on("new_app_shell", "role_workspaces_v2", "compliance_workspace_v2", "sanctions_ongoing_monitoring");
    expect(isFeatureEnabled("sanctions_ongoing_monitoring")).toBe(false);
    on("uk_sanctions_screening");
    expect(isFeatureEnabled("sanctions_ongoing_monitoring")).toBe(true);
  });

  it.each(["aml_provider_integration", "infotrack_ecos_integration"] as const)(
    "%s requires client_onboarding_v2",
    (flag) => {
      on("new_app_shell", "role_workspaces_v2", "compliance_workspace_v2", flag);
      expect(isFeatureEnabled(flag)).toBe(false);
      on("client_onboarding_v2");
      expect(isFeatureEnabled(flag)).toBe(true);
    },
  );

  it("live-provider flags are NOT exposed to the client-safe allow-list", () => {
    // Even with the whole chain on, live-provider flags stay server-only.
    on("new_app_shell", "role_workspaces_v2", "compliance_workspace_v2", "client_onboarding_v2");
    for (const k of LIVE_PROVIDER_FLAGS) on(k);
    const safe = getClientSafeFlags();
    for (const flag of LIVE_PROVIDER_FLAGS) expect(flag in safe).toBe(false);
    // The workspace and onboarding switches ARE client-safe (portal reads onboarding).
    expect("compliance_workspace_v2" in safe).toBe(true);
    expect("client_onboarding_v2" in safe).toBe(true);
  });
});

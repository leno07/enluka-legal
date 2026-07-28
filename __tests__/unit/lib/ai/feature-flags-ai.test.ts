import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { isFeatureEnabled, __resetFeatureFlagProviders } from "@/lib/feature-flags";

/** AI flags default OFF and children require the private_matter_ai parent. */
describe("AI feature flags (parent gating)", () => {
  const saved: Record<string, string | undefined> = {};
  const keys = ["FEATURE_PRIVATE_MATTER_AI", "FEATURE_AI_LAUNCHPAD"];

  beforeEach(() => {
    __resetFeatureFlagProviders();
    for (const k of keys) saved[k] = process.env[k];
  });
  afterEach(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("all AI flags default OFF", () => {
    for (const k of keys) delete process.env[k];
    expect(isFeatureEnabled("private_matter_ai")).toBe(false);
    expect(isFeatureEnabled("ai_launchpad")).toBe(false);
  });

  it("a child stays OFF while the parent is OFF, even if its own env is ON", () => {
    delete process.env.FEATURE_PRIVATE_MATTER_AI;
    process.env.FEATURE_AI_LAUNCHPAD = "true";
    expect(isFeatureEnabled("ai_launchpad")).toBe(false);
  });

  it("a child turns ON only when BOTH parent and child are ON", () => {
    process.env.FEATURE_PRIVATE_MATTER_AI = "true";
    process.env.FEATURE_AI_LAUNCHPAD = "true";
    expect(isFeatureEnabled("ai_launchpad")).toBe(true);
  });

  it("parent ON but child OFF leaves the child OFF", () => {
    process.env.FEATURE_PRIVATE_MATTER_AI = "true";
    delete process.env.FEATURE_AI_LAUNCHPAD;
    expect(isFeatureEnabled("private_matter_ai")).toBe(true);
    expect(isFeatureEnabled("ai_launchpad")).toBe(false);
  });
});

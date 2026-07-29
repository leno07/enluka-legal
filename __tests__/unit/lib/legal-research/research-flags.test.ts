import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isFeatureEnabled,
  getClientSafeFlags,
  __resetFeatureFlagProviders,
  type FeatureFlagKey,
} from "@/lib/feature-flags";

/**
 * Milestone 3P legal-research feature-flag dependency tests (s.3).
 *
 * All default OFF. legal_research_workspace is the parent (requires
 * role_workspaces_v2, and thus new_app_shell); provider/research children require
 * it; AI research memos additionally require private_matter_ai. Commercial-provider
 * flags are server-only (not client-safe). A flag never creates an entitlement.
 */
const ENV: Partial<Record<FeatureFlagKey, string>> = {
  new_app_shell: "FEATURE_NEW_APP_SHELL",
  role_workspaces_v2: "FEATURE_ROLE_WORKSPACES_V2",
  private_matter_ai: "FEATURE_PRIVATE_MATTER_AI",
  legal_research_workspace: "FEATURE_LEGAL_RESEARCH_WORKSPACE",
  find_case_law_integration: "FEATURE_FIND_CASE_LAW_INTEGRATION",
  lexis_uk_integration: "FEATURE_LEXIS_UK_INTEGRATION",
  westlaw_uk_integration: "FEATURE_WESTLAW_UK_INTEGRATION",
  bailii_linkout: "FEATURE_BAILII_LINKOUT",
  ai_research_memos: "FEATURE_AI_RESEARCH_MEMOS",
  legal_citation_review: "FEATURE_LEGAL_CITATION_REVIEW",
  legal_current_awareness: "FEATURE_LEGAL_CURRENT_AWARENESS",
};

const RESEARCH_FLAGS: FeatureFlagKey[] = [
  "legal_research_workspace",
  "find_case_law_integration",
  "lexis_uk_integration",
  "westlaw_uk_integration",
  "bailii_linkout",
  "ai_research_memos",
  "legal_citation_review",
  "legal_current_awareness",
];

const COMMERCIAL_PROVIDER_FLAGS: FeatureFlagKey[] = [
  "find_case_law_integration",
  "lexis_uk_integration",
  "westlaw_uk_integration",
];

describe("Milestone 3P legal-research feature flags", () => {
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

  it("every research flag defaults OFF", () => {
    for (const flag of RESEARCH_FLAGS) expect(isFeatureEnabled(flag)).toBe(false);
  });

  it("legal_research_workspace requires the workspace shell chain", () => {
    on("legal_research_workspace");
    expect(isFeatureEnabled("legal_research_workspace")).toBe(false);
    on("new_app_shell", "role_workspaces_v2");
    expect(isFeatureEnabled("legal_research_workspace")).toBe(true);
  });

  it.each([
    "find_case_law_integration",
    "lexis_uk_integration",
    "westlaw_uk_integration",
    "bailii_linkout",
    "legal_citation_review",
    "legal_current_awareness",
  ] as const)("%s requires the legal_research_workspace parent", (flag) => {
    on("new_app_shell", "role_workspaces_v2", flag);
    expect(isFeatureEnabled(flag)).toBe(false);
    on("legal_research_workspace");
    expect(isFeatureEnabled(flag)).toBe(true);
  });

  it("ai_research_memos requires BOTH legal_research_workspace and private_matter_ai", () => {
    on("new_app_shell", "role_workspaces_v2", "legal_research_workspace", "ai_research_memos");
    expect(isFeatureEnabled("ai_research_memos")).toBe(false);
    on("private_matter_ai");
    expect(isFeatureEnabled("ai_research_memos")).toBe(true);
  });

  it("commercial-provider flags are NOT exposed to the client-safe allow-list", () => {
    on("new_app_shell", "role_workspaces_v2", "legal_research_workspace", ...COMMERCIAL_PROVIDER_FLAGS);
    const safe = getClientSafeFlags();
    for (const flag of COMMERCIAL_PROVIDER_FLAGS) expect(flag in safe).toBe(false);
    // The workspace and BAILII link-out ARE client-safe.
    expect("legal_research_workspace" in safe).toBe(true);
    expect("bailii_linkout" in safe).toBe(true);
  });
});

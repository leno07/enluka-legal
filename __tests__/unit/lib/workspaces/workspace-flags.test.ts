import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isFeatureEnabled,
  getClientSafeFlags,
  __resetFeatureFlagProviders,
  type FeatureFlagKey,
} from "@/lib/feature-flags";

/**
 * Milestone 3M workspace feature-flag dependency tests (s.6).
 *
 * All flags default OFF; workspace flags require new_app_shell (via
 * role_workspaces_v2); AI workspace features require private_matter_ai; the client
 * AI assistant requires BOTH client_portal_v2 and private_matter_ai. No child may
 * activate while any parent is off, even with its own env ON.
 */
const ENV: Record<FeatureFlagKey, string> = {
  new_app_shell: "FEATURE_NEW_APP_SHELL",
  matter_pulse: "FEATURE_MATTER_PULSE",
  work_queue_v2: "FEATURE_WORK_QUEUE_V2",
  matter_command_centre: "FEATURE_MATTER_COMMAND_CENTRE",
  client_360: "FEATURE_CLIENT_360",
  document_workspace_v2: "FEATURE_DOCUMENT_WORKSPACE_V2",
  document_versioning: "FEATURE_DOCUMENT_VERSIONING",
  document_secure_sharing: "FEATURE_DOCUMENT_SECURE_SHARING",
  async_bundle: "FEATURE_ASYNC_BUNDLE",
  deadline_intelligence: "FEATURE_DEADLINE_INTELLIGENCE",
  mobile_api_v1: "FEATURE_MOBILE_API_V1",
  relationship_studio: "FEATURE_RELATIONSHIP_STUDIO",
  private_matter_ai: "FEATURE_PRIVATE_MATTER_AI",
  ai_launchpad: "FEATURE_AI_LAUNCHPAD",
  ai_matter_copilot: "FEATURE_AI_MATTER_COPILOT",
  ai_document_intelligence: "FEATURE_AI_DOCUMENT_INTELLIGENCE",
  ai_actions: "FEATURE_AI_ACTIONS",
  ai_intake: "FEATURE_AI_INTAKE",
  ai_billing: "FEATURE_AI_BILLING",
  ai_firm_intelligence: "FEATURE_AI_FIRM_INTELLIGENCE",
  role_workspaces_v2: "FEATURE_ROLE_WORKSPACES_V2",
  system_admin_workspace_v2: "FEATURE_SYSTEM_ADMIN_WORKSPACE_V2",
  practice_admin_workspace_v2: "FEATURE_PRACTICE_ADMIN_WORKSPACE_V2",
  paralegal_workspace_v2: "FEATURE_PARALEGAL_WORKSPACE_V2",
  solicitor_workspace_v2: "FEATURE_SOLICITOR_WORKSPACE_V2",
  client_portal_v2: "FEATURE_CLIENT_PORTAL_V2",
  client_ai_assistant: "FEATURE_CLIENT_AI_ASSISTANT",
  ai_review_centre: "FEATURE_AI_REVIEW_CENTRE",
  ai_contextual_assistant: "FEATURE_AI_CONTEXTUAL_ASSISTANT",
  admin_ai_operations: "FEATURE_ADMIN_AI_OPERATIONS",
  compliance_workspace_v2: "FEATURE_COMPLIANCE_WORKSPACE_V2",
  client_onboarding_v2: "FEATURE_CLIENT_ONBOARDING_V2",
  uk_sanctions_screening: "FEATURE_UK_SANCTIONS_SCREENING",
  sanctions_ongoing_monitoring: "FEATURE_SANCTIONS_ONGOING_MONITORING",
  aml_provider_integration: "FEATURE_AML_PROVIDER_INTEGRATION",
  infotrack_ecos_integration: "FEATURE_INFOTRACK_ECOS_INTEGRATION",
  uk_sanctions_ingestion: "FEATURE_UK_SANCTIONS_INGESTION",
  legal_research_workspace: "FEATURE_LEGAL_RESEARCH_WORKSPACE",
  find_case_law_integration: "FEATURE_FIND_CASE_LAW_INTEGRATION",
  lexis_uk_integration: "FEATURE_LEXIS_UK_INTEGRATION",
  westlaw_uk_integration: "FEATURE_WESTLAW_UK_INTEGRATION",
  bailii_linkout: "FEATURE_BAILII_LINKOUT",
  ai_research_memos: "FEATURE_AI_RESEARCH_MEMOS",
  legal_citation_review: "FEATURE_LEGAL_CITATION_REVIEW",
  legal_current_awareness: "FEATURE_LEGAL_CURRENT_AWARENESS",
};

const WORKSPACE_FLAGS_3M: FeatureFlagKey[] = [
  "role_workspaces_v2",
  "system_admin_workspace_v2",
  "practice_admin_workspace_v2",
  "paralegal_workspace_v2",
  "solicitor_workspace_v2",
  "client_portal_v2",
  "client_ai_assistant",
  "ai_review_centre",
  "ai_contextual_assistant",
  "admin_ai_operations",
];

describe("Milestone 3M workspace feature flags", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    __resetFeatureFlagProviders();
    for (const envVar of Object.values(ENV)) saved[envVar] = process.env[envVar];
    // Start from a fully clean slate so defaults are exercised.
    for (const envVar of Object.values(ENV)) delete process.env[envVar];
  });
  afterEach(() => {
    for (const envVar of Object.values(ENV)) {
      if (saved[envVar] === undefined) delete process.env[envVar];
      else process.env[envVar] = saved[envVar];
    }
  });

  const on = (...keys: FeatureFlagKey[]) => keys.forEach((k) => (process.env[ENV[k]] = "true"));

  it("every 3M workspace flag defaults OFF", () => {
    for (const flag of WORKSPACE_FLAGS_3M) {
      expect(isFeatureEnabled(flag)).toBe(false);
    }
  });

  it("role_workspaces_v2 stays OFF without new_app_shell, even with its own env ON", () => {
    on("role_workspaces_v2");
    expect(isFeatureEnabled("role_workspaces_v2")).toBe(false);
  });

  it("role_workspaces_v2 turns ON only with new_app_shell ON", () => {
    on("new_app_shell", "role_workspaces_v2");
    expect(isFeatureEnabled("role_workspaces_v2")).toBe(true);
  });

  it.each([
    "system_admin_workspace_v2",
    "practice_admin_workspace_v2",
    "paralegal_workspace_v2",
    "solicitor_workspace_v2",
    "client_portal_v2",
  ] as const)("%s requires new_app_shell via role_workspaces_v2", (flag) => {
    // Own env ON but chain broken at role_workspaces_v2 (no shell) => OFF.
    on(flag, "role_workspaces_v2");
    expect(isFeatureEnabled(flag)).toBe(false);
    // Complete the chain.
    on("new_app_shell");
    expect(isFeatureEnabled(flag)).toBe(true);
  });

  it.each(["ai_review_centre", "ai_contextual_assistant", "admin_ai_operations"] as const)(
    "%s requires private_matter_ai",
    (flag) => {
      on(flag);
      expect(isFeatureEnabled(flag)).toBe(false);
      on("private_matter_ai");
      expect(isFeatureEnabled(flag)).toBe(true);
    },
  );

  it("client_ai_assistant requires BOTH client_portal_v2 and private_matter_ai", () => {
    on(...flagChain());
    // Full chain present: shell -> role_workspaces_v2 -> client_portal_v2, plus PMA.
    expect(isFeatureEnabled("client_ai_assistant")).toBe(true);
  });

  it("client_ai_assistant stays OFF if private_matter_ai is off", () => {
    on("new_app_shell", "role_workspaces_v2", "client_portal_v2", "client_ai_assistant");
    // Missing private_matter_ai.
    expect(isFeatureEnabled("client_portal_v2")).toBe(true);
    expect(isFeatureEnabled("client_ai_assistant")).toBe(false);
  });

  it("client_ai_assistant stays OFF if the client portal is off", () => {
    on("new_app_shell", "role_workspaces_v2", "private_matter_ai", "client_ai_assistant");
    // client_portal_v2 not enabled.
    expect(isFeatureEnabled("client_portal_v2")).toBe(false);
    expect(isFeatureEnabled("client_ai_assistant")).toBe(false);
  });

  it("exposes 3M workspace flags through the client-safe allow-list", () => {
    on(...flagChain());
    const safe = getClientSafeFlags();
    for (const flag of WORKSPACE_FLAGS_3M) {
      expect(flag in safe).toBe(true);
    }
    expect(safe.client_ai_assistant).toBe(true);
  });

  /** Enable the full dependency chain used by the strongest assertions. */
  function flagChain(): FeatureFlagKey[] {
    return ["new_app_shell", "role_workspaces_v2", "client_portal_v2", "private_matter_ai", "client_ai_assistant"];
  }
});

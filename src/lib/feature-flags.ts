import type { Role } from "@prisma/client";

/**
 * Server-side feature-flag service (Milestone 1B, Part A).
 *
 * SECURITY: feature flags gate *product capabilities*, never security. They must
 * NEVER be used to weaken authentication, authorisation or tenant isolation —
 * tenant scoping and RBAC are always enforced regardless of any flag.
 *
 * Resolution order for a flag: registered providers (e.g. a future per-firm
 * database provider) → environment variable → registry default. New product
 * capabilities always default to OFF. Unknown flags fail safe (return false).
 */

export type FeatureFlagKey =
  | "new_app_shell"
  | "matter_pulse"
  | "work_queue_v2"
  | "matter_command_centre"
  | "client_360"
  | "document_workspace_v2"
  | "document_versioning"
  | "document_secure_sharing"
  | "async_bundle"
  | "deadline_intelligence"
  | "mobile_api_v1"
  | "relationship_studio"
  | "private_matter_ai"
  | "ai_launchpad"
  | "ai_matter_copilot"
  | "ai_document_intelligence"
  | "ai_actions"
  | "ai_intake"
  | "ai_billing"
  | "ai_firm_intelligence"
  // Milestone 3M — role-based workspaces.
  | "role_workspaces_v2"
  | "system_admin_workspace_v2"
  | "practice_admin_workspace_v2"
  | "paralegal_workspace_v2"
  | "solicitor_workspace_v2"
  | "client_portal_v2"
  | "client_ai_assistant"
  | "ai_review_centre"
  | "ai_contextual_assistant"
  | "admin_ai_operations"
  // Milestone 3N — compliance workspace and provider architecture.
  | "compliance_workspace_v2"
  | "client_onboarding_v2"
  | "uk_sanctions_screening"
  | "sanctions_ongoing_monitoring"
  | "aml_provider_integration"
  | "infotrack_ecos_integration"
  // Milestone 3O — live sanctions ingestion.
  | "uk_sanctions_ingestion"
  // Milestone 3P — legal research and authority intelligence.
  | "legal_research_workspace"
  | "find_case_law_integration"
  | "lexis_uk_integration"
  | "westlaw_uk_integration"
  | "bailii_linkout"
  | "ai_research_memos"
  | "legal_citation_review"
  | "legal_current_awareness";

export interface FeatureFlagContext {
  firmId?: string;
  userId?: string;
  role?: Role | string;
}

interface FlagDefinition {
  key: FeatureFlagKey;
  description: string;
  /** Environment variable read for this flag. */
  envVar: string;
  /** New capabilities are OFF until explicitly enabled. */
  defaultEnabled: boolean;
  /**
   * Whether this flag may be exposed to the client through the allow-listed
   * safe representation. Server-only capabilities (async work, mobile API) are
   * NOT client-safe. AI capability flags ARE client-safe (they gate UI and only
   * expose product-capability booleans, never secrets or configuration).
   */
  clientSafe: boolean;
  /**
   * Optional parent flag. A child capability is only considered enabled when its
   * parent is ALSO enabled (see `isFeatureEnabled`). This never weakens security;
   * tenant scoping and RBAC are enforced server-side regardless of any flag.
   */
  parent?: FeatureFlagKey | null;
  /**
   * Optional ADDITIONAL parents. A child is only enabled when EVERY parent — the
   * single `parent` and each entry here — is enabled. Used where a capability
   * legitimately depends on two independent switches (e.g. the client AI assistant
   * requires both the client portal and Private Matter AI).
   */
  parents?: readonly FeatureFlagKey[];
}

const FLAG_REGISTRY: Record<FeatureFlagKey, FlagDefinition> = {
  new_app_shell: {
    key: "new_app_shell",
    description: "Render the new application shell / navigation.",
    envVar: "FEATURE_NEW_APP_SHELL",
    defaultEnabled: false,
    clientSafe: true,
  },
  matter_pulse: {
    key: "matter_pulse",
    description: "Show the Matter Pulse rail on the matter workspace.",
    envVar: "FEATURE_MATTER_PULSE",
    defaultEnabled: false,
    clientSafe: true,
  },
  work_queue_v2: {
    key: "work_queue_v2",
    description: "Show the redesigned role-aware Work Queue at /work.",
    envVar: "FEATURE_WORK_QUEUE_V2",
    defaultEnabled: false,
    clientSafe: true,
  },
  matter_command_centre: {
    key: "matter_command_centre",
    description: "Show the redesigned Matter Command Centre on the matter page.",
    envVar: "FEATURE_MATTER_COMMAND_CENTRE",
    defaultEnabled: false,
    clientSafe: true,
  },
  client_360: {
    key: "client_360",
    description: "Show the Clients list and Client 360 experience.",
    envVar: "FEATURE_CLIENT_360",
    defaultEnabled: false,
    clientSafe: true,
  },
  document_workspace_v2: {
    key: "document_workspace_v2",
    description: "Show the central Document Workspace at /documents.",
    envVar: "FEATURE_DOCUMENT_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
  },
  document_versioning: {
    key: "document_versioning",
    description:
      "Show document version history, upload-new-version, restore and comparison.",
    envVar: "FEATURE_DOCUMENT_VERSIONING",
    defaultEnabled: false,
    clientSafe: true,
  },
  document_secure_sharing: {
    key: "document_secure_sharing",
    description: "Show the secure, time-limited document sharing panel.",
    envVar: "FEATURE_DOCUMENT_SECURE_SHARING",
    defaultEnabled: false,
    clientSafe: true,
  },
  async_bundle: {
    key: "async_bundle",
    description: "Route bundle generation through the async worker pipeline.",
    envVar: "FEATURE_ASYNC_BUNDLE",
    defaultEnabled: false,
    clientSafe: false,
  },
  deadline_intelligence: {
    key: "deadline_intelligence",
    description: "Enable the deadline scan / escalation scheduler.",
    envVar: "FEATURE_DEADLINE_INTELLIGENCE",
    defaultEnabled: false,
    clientSafe: false,
  },
  mobile_api_v1: {
    key: "mobile_api_v1",
    description: "Expose the versioned mobile API surface.",
    envVar: "FEATURE_MOBILE_API_V1",
    defaultEnabled: false,
    clientSafe: false,
  },
  relationship_studio: {
    key: "relationship_studio",
    description: "Enable the relationship / loyalty studio capability.",
    envVar: "FEATURE_RELATIONSHIP_STUDIO",
    defaultEnabled: false,
    clientSafe: false,
  },
  private_matter_ai: {
    key: "private_matter_ai",
    description: "Parent switch for permission-filtered, governed Private Matter AI.",
    envVar: "FEATURE_PRIVATE_MATTER_AI",
    defaultEnabled: false,
    clientSafe: true,
    parent: null,
  },
  ai_launchpad: {
    key: "ai_launchpad",
    description: "Show the governed Enluka AI Launchpad. Requires private_matter_ai.",
    envVar: "FEATURE_AI_LAUNCHPAD",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_matter_copilot: {
    key: "ai_matter_copilot",
    description: "Matter Copilot conversational assistance. Requires private_matter_ai.",
    envVar: "FEATURE_AI_MATTER_COPILOT",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_document_intelligence: {
    key: "ai_document_intelligence",
    description: "AI document intelligence. Requires private_matter_ai.",
    envVar: "FEATURE_AI_DOCUMENT_INTELLIGENCE",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_actions: {
    key: "ai_actions",
    description: "AI action proposals for human review. Requires private_matter_ai.",
    envVar: "FEATURE_AI_ACTIONS",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_intake: {
    key: "ai_intake",
    description: "AI-assisted intake support. Requires private_matter_ai.",
    envVar: "FEATURE_AI_INTAKE",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_billing: {
    key: "ai_billing",
    description: "AI billing narrative proposals. Requires private_matter_ai.",
    envVar: "FEATURE_AI_BILLING",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_firm_intelligence: {
    key: "ai_firm_intelligence",
    description: "Firm-level AI intelligence. Requires private_matter_ai.",
    envVar: "FEATURE_AI_FIRM_INTELLIGENCE",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },

  // ----- Milestone 3M: role-based AI workspaces -----
  // All default OFF. Workspace flags require the new app shell; AI workspace
  // features require Private Matter AI. Parent gating is enforced in
  // `isFeatureEnabled`, so no child can activate without every parent.
  role_workspaces_v2: {
    key: "role_workspaces_v2",
    description: "Render role-based workspaces. Requires new_app_shell.",
    envVar: "FEATURE_ROLE_WORKSPACES_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "new_app_shell",
  },
  system_admin_workspace_v2: {
    key: "system_admin_workspace_v2",
    description: "System Administrator platform-operations workspace. Requires role_workspaces_v2.",
    envVar: "FEATURE_SYSTEM_ADMIN_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  practice_admin_workspace_v2: {
    key: "practice_admin_workspace_v2",
    description: "Practice Administrator firm-operations workspace. Requires role_workspaces_v2.",
    envVar: "FEATURE_PRACTICE_ADMIN_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  paralegal_workspace_v2: {
    key: "paralegal_workspace_v2",
    description: "Paralegal preparation workspace. Requires role_workspaces_v2.",
    envVar: "FEATURE_PARALEGAL_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  solicitor_workspace_v2: {
    key: "solicitor_workspace_v2",
    description: "Solicitor decision workspace. Requires role_workspaces_v2.",
    envVar: "FEATURE_SOLICITOR_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  client_portal_v2: {
    key: "client_portal_v2",
    description: "Redesigned governed client portal. Requires role_workspaces_v2.",
    envVar: "FEATURE_CLIENT_PORTAL_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  client_ai_assistant: {
    key: "client_ai_assistant",
    description: "Restricted client-facing AI assistant. Requires client_portal_v2 AND private_matter_ai.",
    envVar: "FEATURE_CLIENT_AI_ASSISTANT",
    defaultEnabled: false,
    clientSafe: true,
    parent: "client_portal_v2",
    parents: ["private_matter_ai"],
  },
  ai_review_centre: {
    key: "ai_review_centre",
    description: "Governed AI Review Centre. Requires private_matter_ai.",
    envVar: "FEATURE_AI_REVIEW_CENTRE",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  ai_contextual_assistant: {
    key: "ai_contextual_assistant",
    description: "In-context AI assistant rail. Requires private_matter_ai.",
    envVar: "FEATURE_AI_CONTEXTUAL_ASSISTANT",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },
  admin_ai_operations: {
    key: "admin_ai_operations",
    description: "AI operations panel for administrators. Requires private_matter_ai.",
    envVar: "FEATURE_ADMIN_AI_OPERATIONS",
    defaultEnabled: false,
    clientSafe: true,
    parent: "private_matter_ai",
  },

  // ----- Milestone 3N: compliance workspace and provider architecture -----
  // All default OFF. The workspace and internal onboarding may be implemented with
  // fixtures in 3N; every LIVE-provider flag stays OFF until a later milestone with
  // its own authorisation. Flags never bypass security or human review.
  compliance_workspace_v2: {
    key: "compliance_workspace_v2",
    description: "Compliance Officer workspace (fixtures in 3N). Requires role_workspaces_v2.",
    envVar: "FEATURE_COMPLIANCE_WORKSPACE_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  client_onboarding_v2: {
    key: "client_onboarding_v2",
    description: "Client onboarding workflow (internal fixtures in 3N). Requires compliance_workspace_v2.",
    envVar: "FEATURE_CLIENT_ONBOARDING_V2",
    defaultEnabled: false,
    clientSafe: true,
    parent: "compliance_workspace_v2",
  },
  uk_sanctions_screening: {
    key: "uk_sanctions_screening",
    description: "LIVE UK sanctions screening. MUST stay OFF until 3O. Requires compliance_workspace_v2.",
    envVar: "FEATURE_UK_SANCTIONS_SCREENING",
    defaultEnabled: false,
    clientSafe: false,
    parent: "compliance_workspace_v2",
  },
  sanctions_ongoing_monitoring: {
    key: "sanctions_ongoing_monitoring",
    description: "LIVE ongoing sanctions monitoring. MUST stay OFF. Requires uk_sanctions_screening.",
    envVar: "FEATURE_SANCTIONS_ONGOING_MONITORING",
    defaultEnabled: false,
    clientSafe: false,
    parent: "uk_sanctions_screening",
  },
  aml_provider_integration: {
    key: "aml_provider_integration",
    description: "LIVE AML provider integration. MUST stay OFF. Requires client_onboarding_v2.",
    envVar: "FEATURE_AML_PROVIDER_INTEGRATION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "client_onboarding_v2",
  },
  infotrack_ecos_integration: {
    key: "infotrack_ecos_integration",
    description: "LIVE InfoTrack eCOS onboarding integration. MUST stay OFF. Requires client_onboarding_v2.",
    envVar: "FEATURE_INFOTRACK_ECOS_INTEGRATION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "client_onboarding_v2",
  },

  // ----- Milestone 3O: live UK sanctions ingestion -----
  // Gates the LIVE feed fetch/activation. MUST stay OFF; even when on, the
  // environment guard additionally requires a non-production environment and a
  // confirmed source on the allow-list. Server-only; never client-safe.
  uk_sanctions_ingestion: {
    key: "uk_sanctions_ingestion",
    description: "LIVE UK sanctions feed ingestion. MUST stay OFF until 3O staging validation. Requires uk_sanctions_screening.",
    envVar: "FEATURE_UK_SANCTIONS_INGESTION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "uk_sanctions_screening",
  },

  // ----- Milestone 3P: legal research and authority intelligence -----
  // All default OFF. legal_research_workspace is the parent feature; provider and
  // research children require it. A flag NEVER creates a provider entitlement —
  // firm/user entitlement is checked separately at runtime. Commercial-provider
  // flags stay OFF until approved commercial + technical prerequisites exist.
  legal_research_workspace: {
    key: "legal_research_workspace",
    description: "Governed legal research workspace (parent feature). Requires role_workspaces_v2.",
    envVar: "FEATURE_LEGAL_RESEARCH_WORKSPACE",
    defaultEnabled: false,
    clientSafe: true,
    parent: "role_workspaces_v2",
  },
  find_case_law_integration: {
    key: "find_case_law_integration",
    description: "Find Case Law provider (fixture in 3P). Requires legal_research_workspace.",
    envVar: "FEATURE_FIND_CASE_LAW_INTEGRATION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "legal_research_workspace",
  },
  lexis_uk_integration: {
    key: "lexis_uk_integration",
    description: "LIVE Lexis+ UK integration. MUST stay OFF pending commercial + API prerequisites. Requires legal_research_workspace.",
    envVar: "FEATURE_LEXIS_UK_INTEGRATION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "legal_research_workspace",
  },
  westlaw_uk_integration: {
    key: "westlaw_uk_integration",
    description: "LIVE Westlaw UK integration. MUST stay OFF pending approved terms. Requires legal_research_workspace.",
    envVar: "FEATURE_WESTLAW_UK_INTEGRATION",
    defaultEnabled: false,
    clientSafe: false,
    parent: "legal_research_workspace",
  },
  bailii_linkout: {
    key: "bailii_linkout",
    description: "BAILII controlled link-out mode. Requires legal_research_workspace.",
    envVar: "FEATURE_BAILII_LINKOUT",
    defaultEnabled: false,
    clientSafe: true,
    parent: "legal_research_workspace",
  },
  ai_research_memos: {
    key: "ai_research_memos",
    description: "Governed AI research memos. Requires legal_research_workspace AND private_matter_ai.",
    envVar: "FEATURE_AI_RESEARCH_MEMOS",
    defaultEnabled: false,
    clientSafe: true,
    parent: "legal_research_workspace",
    parents: ["private_matter_ai"],
  },
  legal_citation_review: {
    key: "legal_citation_review",
    description: "Citation review and treatment states. Requires legal_research_workspace.",
    envVar: "FEATURE_LEGAL_CITATION_REVIEW",
    defaultEnabled: false,
    clientSafe: true,
    parent: "legal_research_workspace",
  },
  legal_current_awareness: {
    key: "legal_current_awareness",
    description: "Legal current-awareness feed. Requires legal_research_workspace.",
    envVar: "FEATURE_LEGAL_CURRENT_AWARENESS",
    defaultEnabled: false,
    clientSafe: true,
    parent: "legal_research_workspace",
  },
};

/**
 * A provider can resolve a flag to a definite boolean, or return `undefined` to
 * defer to the next resolver. A future per-firm database provider implements
 * this interface and is registered without changing any caller.
 */
export interface FeatureFlagProvider {
  name: string;
  resolve(flag: FeatureFlagKey, context?: FeatureFlagContext): boolean | undefined;
}

const providers: FeatureFlagProvider[] = [];

/** Register a higher-priority resolver (consulted before env/default). */
export function registerFeatureFlagProvider(provider: FeatureFlagProvider): void {
  providers.push(provider);
}

/** Test-only: clear registered providers so cases start from env/default. */
export function __resetFeatureFlagProviders(): void {
  providers.length = 0;
}

/** Truthy environment values, recognised case-insensitively after trimming. */
const TRUTHY = new Set(["true", "1", "yes", "on"]);

/** Parse an environment value explicitly; anything unrecognised is false. */
export function parseBooleanEnv(value: string | undefined | null): boolean {
  if (value == null) return false;
  return TRUTHY.has(value.trim().toLowerCase());
}

function isKnownFlag(flag: string): flag is FeatureFlagKey {
  return Object.prototype.hasOwnProperty.call(FLAG_REGISTRY, flag);
}

/**
 * Evaluate a feature flag server-side. Unknown flags return false (fail safe).
 */
export function isFeatureEnabled(
  flag: FeatureFlagKey,
  context?: FeatureFlagContext,
): boolean {
  if (!isKnownFlag(flag)) return false;

  const def = FLAG_REGISTRY[flag];

  // Parent gating: a child capability is never enabled unless EVERY parent is too.
  // Evaluated first so a child can never leak on with any parent off.
  if (def.parent && !isFeatureEnabled(def.parent, context)) return false;
  if (def.parents) {
    for (const parent of def.parents) {
      if (!isFeatureEnabled(parent, context)) return false;
    }
  }

  return resolveOwnFlag(def, context);
}

/** Resolve a single flag's own value (providers → env → default), ignoring any parent. */
function resolveOwnFlag(def: FlagDefinition, context?: FeatureFlagContext): boolean {
  for (const provider of providers) {
    const resolved = provider.resolve(def.key, context);
    if (typeof resolved === "boolean") return resolved;
  }

  const envValue = process.env[def.envVar];
  if (envValue !== undefined) return parseBooleanEnv(envValue);

  return def.defaultEnabled;
}

/** All registered flag keys (does not expose env values or configuration). */
export function listFeatureFlagKeys(): FeatureFlagKey[] {
  return Object.keys(FLAG_REGISTRY) as FeatureFlagKey[];
}

/**
 * Lifecycle capabilities are nested: versioning and secure sharing each require
 * BOTH the new shell AND the document workspace, in addition to their own flag.
 * They remain independently controllable (one can be on while the other is off).
 * This composition NEVER weakens auth/permission/tenancy — those are enforced
 * server-side regardless of any flag.
 */
export function isDocumentVersioningEnabled(context?: FeatureFlagContext): boolean {
  return (
    isFeatureEnabled("new_app_shell", context) &&
    isFeatureEnabled("document_workspace_v2", context) &&
    isFeatureEnabled("document_versioning", context)
  );
}

export function isDocumentSecureSharingEnabled(context?: FeatureFlagContext): boolean {
  return (
    isFeatureEnabled("new_app_shell", context) &&
    isFeatureEnabled("document_workspace_v2", context) &&
    isFeatureEnabled("document_secure_sharing", context)
  );
}

/**
 * Private Matter AI helpers. Parent gating is already enforced inside
 * `isFeatureEnabled`, so a child (e.g. the Launchpad) is only reported enabled
 * when BOTH `private_matter_ai` and the child flag resolve true. These never
 * weaken auth/permission/tenancy, which are enforced server-side regardless.
 */
export function isPrivateMatterAiEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("private_matter_ai", context);
}

export function isAiLaunchpadEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("ai_launchpad", context);
}

/**
 * Milestone 3M workspace helpers. Parent gating is enforced inside
 * `isFeatureEnabled` (workspace flags require `new_app_shell` via
 * `role_workspaces_v2`; the client AI assistant additionally requires
 * `private_matter_ai`), so these report a capability enabled only when every
 * dependency resolves true. None of them weaken auth, RBAC or tenancy.
 */
export function isRoleWorkspacesEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("role_workspaces_v2", context);
}

export function isClientPortalV2Enabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("client_portal_v2", context);
}

export function isClientAiAssistantEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("client_ai_assistant", context);
}

export function isAiReviewCentreEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("ai_review_centre", context);
}

/**
 * Milestone 3N compliance helpers. Parent gating is enforced inside
 * `isFeatureEnabled` (the workspace requires role_workspaces_v2; onboarding and
 * sanctions require the compliance workspace; the live-provider flags require
 * their onboarding/sanctions parent). Every live-provider flag remains OFF in 3N.
 * None of these weaken auth, RBAC, tenancy, audit or human review.
 */
export function isComplianceWorkspaceEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("compliance_workspace_v2", context);
}

export function isClientOnboardingEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("client_onboarding_v2", context);
}

/** LIVE UK sanctions screening. Fixtures are used in 3N regardless of this flag. */
export function isLiveSanctionsScreeningEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("uk_sanctions_screening", context);
}

/**
 * Milestone 3P legal-research helpers. Parent gating is enforced inside
 * `isFeatureEnabled` (research children require legal_research_workspace; AI memos
 * additionally require private_matter_ai). A flag NEVER creates a provider
 * entitlement — firm/user entitlement is checked separately. None weaken auth,
 * RBAC, tenancy, audit or licence controls.
 */
export function isLegalResearchWorkspaceEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("legal_research_workspace", context);
}

export function isAiResearchMemosEnabled(context?: FeatureFlagContext): boolean {
  return isFeatureEnabled("ai_research_memos", context);
}

/**
 * Allow-listed, client-safe representation: only flags marked `clientSafe`, as a
 * plain `{ key: boolean }` map. Never exposes environment variable names,
 * secrets, descriptions or internal configuration.
 */
export function getClientSafeFlags(
  context?: FeatureFlagContext,
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const def of Object.values(FLAG_REGISTRY)) {
    if (def.clientSafe) {
      result[def.key] = isFeatureEnabled(def.key, context);
    }
  }
  return result;
}

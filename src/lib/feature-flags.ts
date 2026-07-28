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
  | "ai_firm_intelligence";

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

  // Parent gating: a child capability is never enabled unless its parent is too.
  // Evaluated first so a child can never leak on with the parent off.
  if (def.parent && !isFeatureEnabled(def.parent, context)) return false;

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

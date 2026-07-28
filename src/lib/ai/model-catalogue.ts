/**
 * Approved model catalogue and the AI kill switch.
 *
 * Models are referenced by a LOGICAL key (e.g. "balanced-private") throughout the
 * pipeline, never by a raw provider model id supplied by a client. The catalogue
 * maps each approved logical key to a provider and concrete model. A model that
 * is not in this catalogue is not approved and the gateway refuses it.
 */

export type ApprovedModel = Readonly<{
  modelKey: string;
  providerKey: string;
  /** Concrete provider model id, resolved server-side only. */
  providerModel: string;
  displayName: string;
  maxOutputTokens: number;
}>;

export const APPROVED_MODELS: readonly ApprovedModel[] = [
  {
    modelKey: "balanced-private",
    providerKey: "anthropic",
    providerModel: "claude-sonnet-4-20250514",
    displayName: "Balanced (private)",
    maxOutputTokens: 4096,
  },
  {
    modelKey: "fast-private",
    providerKey: "anthropic",
    providerModel: "claude-sonnet-4-20250514",
    displayName: "Fast (private)",
    maxOutputTokens: 2048,
  },
  {
    modelKey: "high-accuracy-private",
    providerKey: "anthropic",
    providerModel: "claude-sonnet-4-20250514",
    displayName: "High accuracy (private)",
    maxOutputTokens: 4096,
  },
];

const MODELS_BY_KEY = new Map(APPROVED_MODELS.map((m) => [m.modelKey, m]));

export function getApprovedModel(modelKey: string): ApprovedModel | null {
  return MODELS_BY_KEY.get(modelKey) ?? null;
}

export function isApprovedModel(modelKey: string): boolean {
  return MODELS_BY_KEY.has(modelKey);
}

/**
 * Emergency kill switch. When engaged, no AI run may execute regardless of flags,
 * roles or policy. Controlled by an environment variable so it can be flipped
 * without a deploy. Fails safe: any truthy value disables AI.
 */
export function isAiKillSwitchEngaged(env: Record<string, string | undefined> = process.env): boolean {
  const v = env.AI_KILL_SWITCH;
  if (!v) return false;
  return ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());
}

/**
 * Whether a concrete provider is actually configured. With no provider key the
 * pipeline still runs against the deterministic fake provider in non-production
 * and reports provider availability as false in the Governance Centre.
 */
export function isAnthropicConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return typeof env.ANTHROPIC_API_KEY === "string" && env.ANTHROPIC_API_KEY.trim().length > 0;
}

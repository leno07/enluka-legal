/**
 * Provider-neutral client-onboarding contract (Milestone 3N, s.10).
 *
 * Decouples onboarding orchestration from any electronic-onboarding provider (e.g.
 * a future InfoTrack eCOS integration). In 3N only a deterministic FAKE provider
 * implements it. No provider secrets or raw identity documents pass through these
 * types — only opaque references, statuses and verified events. Webhook payloads
 * are UNTRUSTED until verified.
 */

export type OnboardingCheckType = "IDENTITY" | "AML" | "SOURCE_OF_FUNDS";

export interface CreateOnboardingWorkspaceInput {
  firmId: string;
  /** Opaque local reference (e.g. onboarding case id) — never PII in the id itself. */
  localReference: string;
  subjectKind: "PERSON" | "ORGANISATION";
  /** The minimal display name; full identity evidence is collected by the provider, not stored here. */
  displayName: string;
}

/** An opaque reference to a provider-side workspace. Never a secret. */
export interface ProviderWorkspaceReference {
  providerKey: string;
  externalReference: string;
}

/** An opaque reference to a single provider-side check. */
export interface ProviderCheckReference {
  providerKey: string;
  externalReference: string;
  checkType: OnboardingCheckType;
}

export type OnboardingProviderState = "CREATED" | "IN_PROGRESS" | "COMPLETE" | "CANCELLED" | "ERROR";

export interface OnboardingStatus {
  state: OnboardingProviderState;
  /** Provider-reported per-check states, keyed by check type. Results only, no documents. */
  checks: Readonly<Record<string, "REQUESTED" | "IN_PROGRESS" | "COMPLETE" | "FAILED">>;
}

export interface IdentityCheckRequest {
  workspace: ProviderWorkspaceReference;
  localReference: string;
}
export interface AmlCheckRequest {
  workspace: ProviderWorkspaceReference;
  localReference: string;
}
export interface SourceOfFundsRequest {
  workspace: ProviderWorkspaceReference;
  localReference: string;
}

/** A raw, UNTRUSTED inbound webhook. Verified before any use. */
export interface ProviderWebhookInput {
  /** Raw request body as received. */
  rawBody: string;
  /** Provider signature header value. */
  signature: string | null;
  /** The signing secret, injected server-side (never logged, never stored here). */
  signingSecret: string;
}

/** A verified provider event, produced only after signature verification passes. */
export interface VerifiedProviderEvent {
  verified: true;
  eventType: string;
  externalReference: string;
  /** Monotonic id used to reject replays. */
  eventId: string;
  occurredAt: string;
}

export class WebhookVerificationError extends Error {
  readonly category: "SIGNATURE_MISSING" | "SIGNATURE_INVALID" | "MALFORMED";
  constructor(category: "SIGNATURE_MISSING" | "SIGNATURE_INVALID" | "MALFORMED", message: string) {
    super(message);
    this.name = "WebhookVerificationError";
    this.category = category;
  }
}

export interface ClientOnboardingProvider {
  readonly providerKey: string;
  createWorkspace(input: CreateOnboardingWorkspaceInput): Promise<ProviderWorkspaceReference>;
  getWorkspaceStatus(reference: ProviderWorkspaceReference): Promise<OnboardingStatus>;
  requestIdentityCheck(input: IdentityCheckRequest): Promise<ProviderCheckReference>;
  requestAmlCheck(input: AmlCheckRequest): Promise<ProviderCheckReference>;
  requestSourceOfFunds(input: SourceOfFundsRequest): Promise<ProviderCheckReference>;
  cancelWorkspace(reference: ProviderWorkspaceReference): Promise<void>;
  /** Verify an untrusted webhook; throws {@link WebhookVerificationError} if invalid. */
  verifyWebhook(input: ProviderWebhookInput): Promise<VerifiedProviderEvent>;
}

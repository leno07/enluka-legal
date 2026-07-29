import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  AmlCheckRequest,
  ClientOnboardingProvider,
  CreateOnboardingWorkspaceInput,
  IdentityCheckRequest,
  OnboardingStatus,
  ProviderCheckReference,
  ProviderWebhookInput,
  ProviderWorkspaceReference,
  SourceOfFundsRequest,
  VerifiedProviderEvent,
} from "../contracts";
import { WebhookVerificationError } from "../contracts";

/**
 * Onboarding providers (Milestone 3N, s.10).
 *
 * Only a deterministic FAKE provider is implemented. It performs no network I/O,
 * holds no real identity data, and derives all references deterministically from
 * the local reference so tests are reproducible. Its webhook verification uses a
 * real HMAC-SHA256 comparison so the verification contract is exercised for real.
 *
 * The future InfoTrackEcosAdapter is defined but throws; it invents no endpoints
 * and lists the commercial and technical prerequisites required before any live
 * implementation.
 */

function hmac(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export class FakeOnboardingProvider implements ClientOnboardingProvider {
  readonly providerKey = "enluka-fake-onboarding";

  async createWorkspace(input: CreateOnboardingWorkspaceInput): Promise<ProviderWorkspaceReference> {
    return { providerKey: this.providerKey, externalReference: `ws_${input.localReference}` };
  }

  // The interface passes a workspace reference; the fake status is deterministic
  // and does not need it, so the parameter is omitted (still satisfies the type).
  async getWorkspaceStatus(): Promise<OnboardingStatus> {
    return {
      state: "IN_PROGRESS",
      checks: { IDENTITY: "IN_PROGRESS", AML: "REQUESTED", SOURCE_OF_FUNDS: "REQUESTED" },
    };
  }

  async requestIdentityCheck(input: IdentityCheckRequest): Promise<ProviderCheckReference> {
    return { providerKey: this.providerKey, externalReference: `chk_id_${input.localReference}`, checkType: "IDENTITY" };
  }
  async requestAmlCheck(input: AmlCheckRequest): Promise<ProviderCheckReference> {
    return { providerKey: this.providerKey, externalReference: `chk_aml_${input.localReference}`, checkType: "AML" };
  }
  async requestSourceOfFunds(input: SourceOfFundsRequest): Promise<ProviderCheckReference> {
    return { providerKey: this.providerKey, externalReference: `chk_sof_${input.localReference}`, checkType: "SOURCE_OF_FUNDS" };
  }
  async cancelWorkspace(): Promise<void> {
    // No-op for the fake provider (the workspace reference is not needed).
  }

  /** Verify an untrusted webhook with a real HMAC comparison. */
  async verifyWebhook(input: ProviderWebhookInput): Promise<VerifiedProviderEvent> {
    if (!input.signature) {
      throw new WebhookVerificationError("SIGNATURE_MISSING", "Missing webhook signature.");
    }
    const expected = hmac(input.signingSecret, input.rawBody);
    const provided = input.signature;
    // Constant-time compare; unequal lengths fail closed.
    const expectedBuf = Buffer.from(expected);
    const providedBuf = Buffer.from(provided);
    if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
      throw new WebhookVerificationError("SIGNATURE_INVALID", "Webhook signature does not match.");
    }
    let parsed: { eventType?: string; externalReference?: string; eventId?: string; occurredAt?: string };
    try {
      parsed = JSON.parse(input.rawBody);
    } catch {
      throw new WebhookVerificationError("MALFORMED", "Webhook body is not valid JSON.");
    }
    if (!parsed.eventType || !parsed.externalReference || !parsed.eventId) {
      throw new WebhookVerificationError("MALFORMED", "Webhook body is missing required fields.");
    }
    return {
      verified: true,
      eventType: parsed.eventType,
      externalReference: parsed.externalReference,
      eventId: parsed.eventId,
      occurredAt: parsed.occurredAt ?? "1970-01-01T00:00:00.000Z",
    };
  }

  /** Helper for tests/fixtures: sign a body the way the fake provider expects. */
  static sign(secret: string, body: string): string {
    return hmac(secret, body);
  }
}

/**
 * Future InfoTrack eCOS onboarding adapter. Defined to prove the contract fits a
 * real electronic client-onboarding provider, but NOT implemented in 3N: it
 * invents no endpoints and performs no live calls. Live implementation requires
 * the prerequisites in {@link INFOTRACK_PREREQUISITES} and the
 * infotrack_ecos_integration flag (which stays OFF).
 */
export const INFOTRACK_PREREQUISITES = [
  "commercial agreement",
  "API documentation",
  "sandbox access",
  "webhook-signing specification",
  "supported checks",
  "data-processing terms",
  "data-location review",
  "retention policy",
  "incident process",
  "service-level expectations",
  "cost model",
  "termination and export process",
] as const;

export class InfoTrackEcosAdapter implements ClientOnboardingProvider {
  readonly providerKey = "infotrack-ecos";

  private notYet(): never {
    throw new Error(
      "InfoTrackEcosAdapter is not implemented in Milestone 3N. Live implementation requires the documented prerequisites and the infotrack_ecos_integration flag (delivered in a later milestone).",
    );
  }

  async createWorkspace(): Promise<ProviderWorkspaceReference> {
    return this.notYet();
  }
  async getWorkspaceStatus(): Promise<OnboardingStatus> {
    return this.notYet();
  }
  async requestIdentityCheck(): Promise<ProviderCheckReference> {
    return this.notYet();
  }
  async requestAmlCheck(): Promise<ProviderCheckReference> {
    return this.notYet();
  }
  async requestSourceOfFunds(): Promise<ProviderCheckReference> {
    return this.notYet();
  }
  async cancelWorkspace(): Promise<void> {
    return this.notYet();
  }
  async verifyWebhook(): Promise<VerifiedProviderEvent> {
    return this.notYet();
  }
}

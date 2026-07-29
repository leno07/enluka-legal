import type { LegalResearchContext, LegalResearchProvider } from "./contracts";
import { evaluateProviderEntitlement } from "./entitlements";

/**
 * Provider access model (Milestone 3Q-R2A, s.10).
 *
 * Maps each registered provider to a page-facing access status, WITHOUT exposing
 * credentials. A feature flag never creates an entitlement — commercial providers
 * without a firm/user grant are ENTITLEMENT_REQUIRED; commercial providers that are
 * entitled but have no approved live configuration are CONFIGURATION_REQUIRED;
 * public fixture/link-out sources are AVAILABLE/LIMITED. Pure and testable.
 */

export type ProviderAccessStatus =
  | "AVAILABLE"
  | "LIMITED"
  | "ENTITLEMENT_REQUIRED"
  | "CONFIGURATION_REQUIRED"
  | "UNAVAILABLE"
  | "DISABLED";

export interface ProviderAccessRow {
  providerKey: string;
  providerDisplayName: string;
  status: ProviderAccessStatus;
  /** Non-confidential source label for the UI (never "live" unless truly live). */
  sourceLabel: "FIXTURE" | "LINK_OUT" | "COMMERCIAL" | "LIVE";
  firmEntitled: boolean;
  userEntitled: boolean;
  capabilities: {
    search: boolean;
    fullText: boolean;
    aiAnalysis: boolean;
    deepLink: boolean;
    citator: boolean;
    currentAwareness: boolean;
  };
  blocker: string | null;
}

/** Commercial providers whose LIVE access is not yet approved in this build. */
const BLOCKED_COMMERCIAL = new Set(["lexis-uk", "westlaw-uk"]);

export function buildProviderAccess(
  providers: readonly LegalResearchProvider[],
  context: LegalResearchContext,
): ProviderAccessRow[] {
  return providers.map((p) => {
    const caps = p.capabilities();
    const entitlement = evaluateProviderEntitlement(p.providerKey, caps, context);
    const firmEntitled = !caps.requiresFirmEntitlement || context.entitlements.firmEntitlements.includes(p.providerKey);
    const userEntitled = !caps.requiresUserEntitlement || context.entitlements.userEntitlements.includes(p.providerKey);

    const isCommercial = caps.requiresFirmEntitlement || caps.requiresUserEntitlement;
    const isLinkOut = !caps.search && caps.deepLinking;

    let status: ProviderAccessStatus;
    let blocker: string | null = null;
    let sourceLabel: ProviderAccessRow["sourceLabel"];

    if (isCommercial && !entitlement.usable) {
      status = "ENTITLEMENT_REQUIRED";
      blocker = "Firm and user entitlement required.";
      sourceLabel = "COMMERCIAL";
    } else if (BLOCKED_COMMERCIAL.has(p.providerKey)) {
      status = "CONFIGURATION_REQUIRED";
      blocker = "Approved commercial API access and configuration required.";
      sourceLabel = "COMMERCIAL";
    } else if (isLinkOut) {
      status = "LIMITED";
      blocker = "Link-out only; no search or full text.";
      sourceLabel = "LINK_OUT";
    } else {
      status = "AVAILABLE";
      sourceLabel = "FIXTURE";
    }

    return {
      providerKey: p.providerKey,
      providerDisplayName: p.providerDisplayName,
      status,
      sourceLabel,
      firmEntitled,
      userEntitled,
      capabilities: {
        search: caps.search,
        fullText: caps.fullTextRetrieval,
        aiAnalysis: caps.aiAnalysis,
        deepLink: caps.deepLinking,
        citator: caps.citator,
        currentAwareness: caps.currentAwareness,
      },
      blocker,
    };
  });
}

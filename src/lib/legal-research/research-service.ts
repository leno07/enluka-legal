import {
  NOT_EXHAUSTIVE_NOTICE,
  ProviderUnavailableError,
  type LegalAuthority,
  type LegalResearchContext,
  type LegalResearchProvider,
  type LegalResearchSearchRequest,
} from "./contracts";
import { evaluateProviderEntitlement } from "./entitlements";
import { findConflictingDuplicates } from "./citations";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import { canUseResearch } from "./entitlements";

/**
 * Research orchestration (Milestone 3P, s.13).
 *
 * Runs a query across only the providers the firm/user is ENTITLED to, keeps
 * results SEPARATED by provider (never merging source provenance), surfaces
 * duplicates without merging, and always carries the not-exhaustive notice. A
 * provider outage or unavailable state is reported per provider, not fatal. Fails
 * closed: a workspace without research capability (e.g. a System Administrator)
 * gets nothing.
 */

export interface ProviderSearchOutcome {
  providerKey: string;
  providerDisplayName: string;
  available: boolean;
  /** Why unavailable, if so (entitlement, prerequisites, outage). */
  unavailableReason: string | null;
  authorities: readonly LegalAuthority[];
  total: number;
}

export interface ResearchSearchResponse {
  entitled: boolean;
  perProvider: readonly ProviderSearchOutcome[];
  /** Duplicate citations with conflicting metadata, flagged not merged. */
  conflictingDuplicates: readonly { citation: string; providers: string[] }[];
  notExhaustiveNotice: string;
}

export async function runResearchSearch(args: {
  workspace: Pick<WorkspaceContext, "has">;
  providers: readonly LegalResearchProvider[];
  request: LegalResearchSearchRequest;
  context: LegalResearchContext;
}): Promise<ResearchSearchResponse> {
  if (!canUseResearch(args.workspace)) {
    return { entitled: false, perProvider: [], conflictingDuplicates: [], notExhaustiveNotice: NOT_EXHAUSTIVE_NOTICE };
  }

  const outcomes: ProviderSearchOutcome[] = [];
  const allForDedup: { citation: string; court: string | null; decisionDate: string | null; providerKey: string }[] = [];

  for (const provider of args.providers) {
    const caps = provider.capabilities();
    const entitlement = evaluateProviderEntitlement(provider.providerKey, caps, args.context);
    if (!entitlement.usable) {
      outcomes.push({ providerKey: provider.providerKey, providerDisplayName: provider.providerDisplayName, available: false, unavailableReason: entitlement.reason, authorities: [], total: 0 });
      continue;
    }
    if (!caps.search) {
      outcomes.push({ providerKey: provider.providerKey, providerDisplayName: provider.providerDisplayName, available: false, unavailableReason: "This provider is link-out only and is not searched here.", authorities: [], total: 0 });
      continue;
    }
    try {
      const result = await provider.search(args.request, args.context);
      outcomes.push({ providerKey: provider.providerKey, providerDisplayName: provider.providerDisplayName, available: true, unavailableReason: null, authorities: result.authorities, total: result.total });
      for (const a of result.authorities) {
        if (a.neutralCitation) allForDedup.push({ citation: a.neutralCitation, court: a.court, decisionDate: a.decisionDate, providerKey: a.providerKey });
      }
    } catch (error) {
      const reason = error instanceof ProviderUnavailableError ? error.message : "The provider is temporarily unavailable.";
      outcomes.push({ providerKey: provider.providerKey, providerDisplayName: provider.providerDisplayName, available: false, unavailableReason: reason, authorities: [], total: 0 });
    }
  }

  return {
    entitled: true,
    perProvider: outcomes,
    conflictingDuplicates: findConflictingDuplicates(allForDedup),
    notExhaustiveNotice: NOT_EXHAUSTIVE_NOTICE,
  };
}

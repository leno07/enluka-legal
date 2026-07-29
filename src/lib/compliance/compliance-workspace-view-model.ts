import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  capabilityGatedSection,
} from "@/lib/workspaces/workspace-view-model";

/**
 * Compliance Overview view model (Milestone 3N, s.5).
 *
 * The compliance officer's home. Sections are capability-gated on the compliance
 * capabilities the officer holds, and each carries an explicit availability so
 * "nothing to review" reads differently from "could not load". Data is injected
 * (fixtures in 3N) so the builder is pure and testable; the real source queries
 * the firm-scoped compliance tables and never another firm's data.
 */
export interface ComplianceOverviewData {
  sanctions(): Promise<{
    screeningsAwaitingReview: number;
    potentialMatches: number;
    screeningFailures: number;
    staleScreenings: number;
  }>;
  onboarding(): Promise<{
    casesAwaitingInformation: number;
    identityChecksPending: number;
    sourceOfFundsRequests: number;
  }>;
  escalationsAndBlocks(): Promise<{
    escalatedToMlro: number;
    mattersBlockedFromOpening: number;
  }>;
  operations(): Promise<{
    providerFailures: number;
    complianceReviewAgeingDays: number;
  }>;
}

export async function buildComplianceOverviewViewModel(
  context: WorkspaceContext,
  data: ComplianceOverviewData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  const sanctions = await data.sanctions();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.reviewSanctions",
      "sanctions",
      "Sanctions review",
      () =>
        sanctions.potentialMatches > 0 || sanctions.screeningFailures > 0 || sanctions.staleScreenings > 0
          ? actionRequiredSection("sanctions", "Sanctions review", sanctions, "Potential matches or failures need review.")
          : operationalSection("sanctions", "Sanctions review", sanctions),
      "Sanctions review is not available for your workspace.",
    ),
  );

  const onboarding = await data.onboarding();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.viewCases",
      "onboarding",
      "New client onboarding",
      () =>
        onboarding.casesAwaitingInformation > 0 || onboarding.identityChecksPending > 0
          ? actionRequiredSection("onboarding", "New client onboarding", onboarding, "Onboarding cases need attention.")
          : operationalSection("onboarding", "New client onboarding", onboarding),
      "Onboarding is not available for your workspace.",
    ),
  );

  const escalations = await data.escalationsAndBlocks();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.viewCases",
      "escalations",
      "Escalations and blocked matters",
      () =>
        escalations.escalatedToMlro > 0 || escalations.mattersBlockedFromOpening > 0
          ? actionRequiredSection("escalations", "Escalations and blocked matters", escalations, "Cases are escalated or blocking a matter.")
          : operationalSection("escalations", "Escalations and blocked matters", escalations),
      "Not available for your workspace.",
    ),
  );

  const operations = await data.operations();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.viewCases",
      "operations",
      "Provider health and ageing",
      () =>
        operations.providerFailures > 0
          ? actionRequiredSection("operations", "Provider health and ageing", operations, "A provider has failures.")
          : operationalSection("operations", "Provider health and ageing", operations),
      "Not available for your workspace.",
    ),
  );

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

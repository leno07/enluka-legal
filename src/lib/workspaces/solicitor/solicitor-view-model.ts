import type { WorkspaceContext } from "../workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  capabilityGatedSection,
} from "../workspace-view-model";

/**
 * Solicitor workspace view model (Milestone 3M, s.11, s.15).
 *
 * Focused on decisions only a solicitor can make: deadlines to confirm, conflict
 * candidates to clear, high-risk AI output to review and client communications to
 * approve. The high-risk review section is capability-gated on `ai.reviewHighRisk`
 * (held by a solicitor), so it is operational here. Nothing is auto-confirmed; the
 * counts drive a work list, and each item is approved through the governed flow.
 */
export type SolicitorDecisions = Readonly<{
  deadlinesToConfirm: number;
  conflictCandidatesToClear: number;
  highRiskAiAwaitingReview: number;
  communicationsAwaitingApproval: number;
  draftsAwaitingReview: number;
  mattersWithoutRecentUpdate: number;
  unrecordedBillableActivity: number;
}>;

export interface SolicitorData {
  decisions(): Promise<SolicitorDecisions>;
}

export async function buildSolicitorViewModel(
  context: WorkspaceContext,
  data: SolicitorData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  const decisions = await data.decisions();
  const pressing =
    decisions.deadlinesToConfirm > 0 ||
    decisions.conflictCandidatesToClear > 0 ||
    decisions.communicationsAwaitingApproval > 0;
  sections.push(
    pressing
      ? actionRequiredSection("decisions", "Decisions required today", decisions, "Legal decisions are waiting.")
      : operationalSection("decisions", "Decisions required today", decisions),
  );

  // High-risk AI review — available to a solicitor.
  sections.push(
    capabilityGatedSection(
      context,
      "ai.reviewHighRisk",
      "high-risk-review",
      "High-risk AI awaiting review",
      () =>
        decisions.highRiskAiAwaitingReview > 0
          ? actionRequiredSection(
              "high-risk-review",
              "High-risk AI awaiting review",
              { count: decisions.highRiskAiAwaitingReview },
              "Review the evidence before approving.",
            )
          : operationalSection("high-risk-review", "High-risk AI awaiting review", { count: 0 }),
      "High-risk AI review is not available for your workspace.",
    ),
  );

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

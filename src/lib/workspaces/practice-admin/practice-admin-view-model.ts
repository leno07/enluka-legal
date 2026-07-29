import type { WorkspaceContext } from "../workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  capabilityGatedSection,
} from "../workspace-view-model";

/**
 * Practice Administrator workspace view model (Milestone 3M, s.9, s.15).
 *
 * A Firm Operations Command Centre: matters needing intervention, overdue work,
 * unconfirmed deadlines, service exceptions, plus an AI Operations view of
 * high-risk output awaiting review, rejection trends and incidents. Firm figures
 * are exposed only through capability gates the practice administrator holds
 * (`firm.operations`, `firm.financialOversight`, `ai.governanceOperations`);
 * confidential per-matter content still flows through the ordinary matter-access
 * checks in the underlying services, never from administrative authority alone.
 */
export type FirmOperations = Readonly<{
  mattersRequiringIntervention: number;
  overdueWork: number;
  unconfirmedDeadlines: number;
  inactiveMatters: number;
  clientUpdatesOverdue: number;
  failedBundles: number;
  scanFailures: number;
  serviceLevelExceptions: number;
}>;

export type FirmAiOperations = Readonly<{
  highRiskAwaitingReview: number;
  rejectionRate: number;
  citationFailures: number;
  failedPrompts: number;
  openIncidents: number;
  killSwitchEngaged: boolean;
}>;

export type FirmFinancialExceptions = Readonly<{
  wipOverThreshold: number;
  agedUnbilled: number;
}>;

export interface PracticeAdminData {
  firmOperations(): Promise<FirmOperations>;
  aiOperations(): Promise<FirmAiOperations>;
  financialExceptions(): Promise<FirmFinancialExceptions>;
}

export async function buildPracticeAdminViewModel(
  context: WorkspaceContext,
  data: PracticeAdminData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  const ops = await data.firmOperations();
  const pressing =
    ops.mattersRequiringIntervention > 0 || ops.unconfirmedDeadlines > 0 || ops.serviceLevelExceptions > 0;
  sections.push(
    capabilityGatedSection(
      context,
      "firm.operations",
      "firm-operations",
      "Firm operations",
      () =>
        pressing
          ? actionRequiredSection("firm-operations", "Firm operations", ops, "Matters need intervention.")
          : operationalSection("firm-operations", "Firm operations", ops),
      "Firm operations are not available for your workspace.",
    ),
  );

  const ai = await data.aiOperations();
  sections.push(
    capabilityGatedSection(
      context,
      "ai.governanceOperations",
      "ai-operations",
      "AI operations",
      () =>
        ai.killSwitchEngaged || ai.openIncidents > 0 || ai.highRiskAwaitingReview > 0
          ? actionRequiredSection("ai-operations", "AI operations", ai, "Review AI output or incidents.")
          : operationalSection("ai-operations", "AI operations", ai),
      "AI operations are not available for your workspace.",
    ),
  );

  const finance = await data.financialExceptions();
  sections.push(
    capabilityGatedSection(
      context,
      "firm.financialOversight",
      "financial-exceptions",
      "Financial exceptions",
      () => operationalSection("financial-exceptions", "Financial exceptions", finance),
      "Financial oversight is not available for your workspace.",
    ),
  );

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

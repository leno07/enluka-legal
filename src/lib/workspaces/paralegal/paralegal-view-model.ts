import type { WorkspaceContext } from "../workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  capabilityGatedSection,
} from "../workspace-view-model";

/**
 * Paralegal workspace view model (Milestone 3M, s.10, s.15).
 *
 * Organised around a paralegal's day: work due, documents to classify, dates to
 * validate and drafts awaiting solicitor approval. Governed AI PREPARATION is
 * offered (the paralegal holds `ai.prepare`), but any high-risk APPROVAL section
 * is capability-gated on `ai.reviewHighRisk`, which the paralegal does not hold —
 * so it is always policy-restricted. A paralegal can prepare; a solicitor approves.
 */
export type ParalegalWorkload = Readonly<{
  tasksDueToday: number;
  overdueTasks: number;
  documentsAwaitingClassification: number;
  datesAwaitingValidation: number;
  draftsAwaitingSolicitor: number;
  timeNotYetRecorded: number;
}>;

/** The governed AI preparation a paralegal may request (labels only). */
export const PARALEGAL_AI_PREPARATION = [
  "Document summary",
  "Party extraction",
  "Date and obligation extraction",
  "Chronology proposal",
  "Document classification and naming",
  "Client update draft",
  "Attendance note draft",
  "Billing narrative proposal",
  "Conflict-party extraction",
] as const;

export interface ParalegalData {
  workload(): Promise<ParalegalWorkload>;
}

export async function buildParalegalViewModel(
  context: WorkspaceContext,
  data: ParalegalData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  const workload = await data.workload();
  const needsAttention =
    workload.overdueTasks > 0 ||
    workload.documentsAwaitingClassification > 0 ||
    workload.datesAwaitingValidation > 0;
  sections.push(
    needsAttention
      ? actionRequiredSection("my-work", "My work today", workload, "Items are waiting on you.")
      : operationalSection("my-work", "My work today", workload),
  );

  // Governed AI preparation (allowed for a paralegal).
  sections.push(
    capabilityGatedSection(
      context,
      "ai.prepare",
      "ai-preparation",
      "AI preparation",
      () => operationalSection("ai-preparation", "AI preparation", { available: PARALEGAL_AI_PREPARATION }),
      "AI preparation is not available for your workspace.",
    ),
  );

  // High-risk approval is NOT available to a paralegal; it escalates to a solicitor.
  sections.push(
    capabilityGatedSection(
      context,
      "ai.reviewHighRisk",
      "high-risk-approval",
      "High-risk approvals",
      () => operationalSection("high-risk-approval", "High-risk approvals", { note: "unreachable for paralegal" }),
      "High-risk approvals are handled by a solicitor. Your drafts are escalated for approval.",
    ),
  );

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

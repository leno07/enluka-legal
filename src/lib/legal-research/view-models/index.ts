import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  restrictedSection,
} from "@/lib/workspaces/workspace-view-model";
import { canUseResearch } from "../entitlements";
import type { ProviderAvailability } from "../entitlements";

/**
 * Research workspace view model (Milestone 3P, s.7).
 *
 * The Research Home sections, capability-gated. A persona without research
 * capability (e.g. a System Administrator) gets a fully restricted workspace —
 * administration never grants access to research content. Injected data keeps the
 * builder pure; the concrete source is firm- and matter-scoped.
 */

export interface ResearchHomeData {
  activeResearch(): Promise<{ openQueries: number; recentRuns: number }>;
  savedByMatter(): Promise<{ mattersWithSavedAuthorities: number; totalSaved: number }>;
  memos(): Promise<{ awaitingReview: number; approved: number }>;
  requests(): Promise<{ open: number; overdue: number }>;
  providerAccess(): Promise<readonly ProviderAvailability[]>;
}

export async function buildResearchHomeViewModel(
  context: WorkspaceContext,
  data: ResearchHomeData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  if (!canUseResearch(context)) {
    sections.push(restrictedSection("research-home", "Legal research", "Research is available to legal professionals only."));
    return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
  }

  const active = await data.activeResearch();
  sections.push(operationalSection("active-research", "Active research", active));

  const saved = await data.savedByMatter();
  sections.push(operationalSection("saved-by-matter", "Authorities by matter", saved));

  const memos = await data.memos();
  sections.push(
    memos.awaitingReview > 0
      ? actionRequiredSection("memos", "Research memos", memos, "Memos are awaiting review.")
      : operationalSection("memos", "Research memos", memos),
  );

  const requests = await data.requests();
  sections.push(
    requests.overdue > 0
      ? actionRequiredSection("requests", "Research requests", requests, "Research requests are overdue.")
      : operationalSection("requests", "Research requests", requests),
  );

  const providers = await data.providerAccess();
  sections.push(operationalSection("provider-access", "Provider access", providers));

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

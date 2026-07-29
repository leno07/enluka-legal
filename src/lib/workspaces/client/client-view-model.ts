import type { WorkspaceContext } from "../workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  restrictedSection,
} from "../workspace-view-model";
import { projectMatterForClient, type InternalMatterForClient, type ClientMatterProjection } from "./client-projection";

/**
 * Client workspace view model (Milestone 3M, s.12, s.15).
 *
 * Built ONLY from safe client projections (see client-projection). If the context
 * is not a client persona (does not hold `client.portal`), every section is
 * policy-restricted — the internal personas use their own workspaces, never this
 * one. The builder never touches internal records directly; it receives already
 * internal shapes and projects them, so no internal field can reach the client.
 */
export interface ClientData {
  matters(): Promise<readonly InternalMatterForClient[]>;
}

export async function buildClientViewModel(
  context: WorkspaceContext,
  data: ClientData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  if (!context.has("client.portal")) {
    // Internal personas never see the client workspace.
    sections.push(restrictedSection("client-home", "Your matters", "This workspace is for clients only."));
    return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
  }

  const internalMatters = await data.matters();
  const projections: ClientMatterProjection[] = internalMatters.map(projectMatterForClient);

  sections.push(operationalSection("my-matters", "My matters", projections));

  const actionsOutstanding = projections.flatMap((m) => m.actionsRequired.filter((a) => !a.completed));
  sections.push(
    actionsOutstanding.length > 0
      ? actionRequiredSection("actions", "Actions required from you", actionsOutstanding, "Your legal team needs these from you.")
      : operationalSection("actions", "Actions required from you", actionsOutstanding),
  );

  const appointments = projections.flatMap((m) => m.upcomingAppointments);
  sections.push(operationalSection("appointments", "Upcoming appointments", appointments));

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

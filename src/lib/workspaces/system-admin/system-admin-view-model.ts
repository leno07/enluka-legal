import type { WorkspaceContext } from "../workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  degradedSection,
  actionRequiredSection,
  capabilityGatedSection,
} from "../workspace-view-model";

/**
 * System Administrator workspace view model (Milestone 3M, s.8, s.15).
 *
 * Platform operations on AGGREGATE, non-confidential signals only. This builder
 * deliberately exposes NO confidential matter content: the one matter-facing
 * section is capability-gated on `matter.confidentialContent`, which a system
 * administrator does not hold, so it resolves to a policy-restricted section. That
 * is the visible proof of the "administration does not grant matter access" rule.
 *
 * Data is injected via {@link SystemAdminData} so the builder is pure and testable
 * without a database. The real provider supplies firm-scoped aggregates and never
 * reads document bodies, notes or client identity evidence.
 */
export type PlatformHealth = Readonly<{
  web: "operational" | "degraded" | "unavailable";
  worker: "operational" | "degraded" | "unavailable";
  scheduler: "operational" | "degraded" | "unavailable";
  malwareScanner: "operational" | "degraded" | "unavailable";
  queueBacklog: number;
  failedJobs: number;
}>;

export type AiGovernancePosture = Readonly<{
  killSwitchEngaged: boolean;
  providerMode: "fake" | "live";
  providerAvailable: boolean;
  failedRuns: number;
  openIncidents: number;
}>;

export type AccessSummary = Readonly<{
  totalUsers: number;
  activeUsers: number;
  pendingInvites: number;
}>;

export interface SystemAdminData {
  platformHealth(): Promise<PlatformHealth>;
  aiGovernance(): Promise<AiGovernancePosture>;
  accessSummary(): Promise<AccessSummary>;
}

export async function buildSystemAdminViewModel(
  context: WorkspaceContext,
  data: SystemAdminData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  // Platform health.
  const health = await data.platformHealth();
  const anyDown = [health.web, health.worker, health.scheduler, health.malwareScanner].some(
    (s) => s !== "operational",
  );
  sections.push(
    anyDown || health.failedJobs > 0
      ? actionRequiredSection("platform-health", "Platform health", health, "A service or job needs attention.")
      : operationalSection("platform-health", "Platform health", health),
  );

  // AI governance posture (aggregate).
  const governance = await data.aiGovernance();
  sections.push(
    governance.killSwitchEngaged || governance.openIncidents > 0 || governance.failedRuns > 0
      ? actionRequiredSection("ai-governance", "AI governance", governance, "Review AI incidents or failed runs.")
      : operationalSection("ai-governance", "AI governance", governance),
  );

  // Users and access.
  const access = await data.accessSummary();
  sections.push(
    access.pendingInvites > 0
      ? degradedSection("access", "Users and access", access, `${access.pendingInvites} invitations pending.`)
      : operationalSection("access", "Users and access", access),
  );

  // Matter oversight is confidential and NOT available to a system administrator.
  // Gated so the workspace shows an explicit restriction rather than data.
  sections.push(
    capabilityGatedSection(
      context,
      "matter.confidentialContent",
      "matter-oversight",
      "Matter oversight",
      () => operationalSection("matter-oversight", "Matter oversight", { note: "not reachable for system admin" }),
      "Confidential matter content is not available to platform administration.",
    ),
  );

  return {
    persona: context.persona,
    capabilities: context.capabilities,
    generatedAt: "",
    sections,
  };
}

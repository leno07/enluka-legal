import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import {
  type WorkspaceViewModel,
  type WorkspaceSection,
  operationalSection,
  actionRequiredSection,
  degradedSection,
  capabilityGatedSection,
} from "@/lib/workspaces/workspace-view-model";

/**
 * Compliance review experience view model (Milestone 3O, s.10).
 *
 * Wires the sanctions dataset health, screening queue, monitoring alerts,
 * operational holds and provider health into capability-gated sections with
 * explicit availability. A stale dataset surfaces as a degraded section — a real
 * compliance signal — rather than being silently trusted. Injected data keeps the
 * builder pure; the concrete source is firm-scoped.
 */

export interface DatasetHealth {
  source: string;
  activeSnapshotId: string | null;
  lastRefreshedAt: string | null; // ISO
  officialLastUpdated: string | null;
  recordCount: number;
  importStatus: "VALIDATED" | "PARTIAL" | "REJECTED" | "NONE";
  /** Whether the active dataset is older than the firm's staleness threshold. */
  stale: boolean;
}

export interface ComplianceReviewData {
  datasetHealth(): Promise<DatasetHealth>;
  screeningQueue(): Promise<{ awaitingReview: number; potentialMatches: number; errors: number }>;
  monitoringAlerts(): Promise<{ open: number; changedSinceClear: number }>;
  operationalHolds(): Promise<{ active: number; blockingMatterOpening: number }>;
  providerHealth(): Promise<{ onboardingProviderUp: boolean; failedChecks: number }>;
}

export async function buildComplianceReviewViewModel(
  context: WorkspaceContext,
  data: ComplianceReviewData,
): Promise<WorkspaceViewModel> {
  const sections: WorkspaceSection<unknown>[] = [];

  const health = await data.datasetHealth();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.reviewSanctions",
      "dataset-health",
      "Sanctions dataset health",
      () =>
        health.importStatus === "REJECTED" || health.activeSnapshotId === null
          ? actionRequiredSection("dataset-health", "Sanctions dataset health", health, "No valid active sanctions dataset.")
          : health.stale
            ? degradedSection("dataset-health", "Sanctions dataset health", health, "The active sanctions dataset is stale; refresh before relying on screenings.")
            : operationalSection("dataset-health", "Sanctions dataset health", health),
      "Sanctions dataset health is not available for your workspace.",
    ),
  );

  const queue = await data.screeningQueue();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.reviewSanctions",
      "screening-queue",
      "Screening queue",
      () =>
        queue.potentialMatches > 0 || queue.errors > 0
          ? actionRequiredSection("screening-queue", "Screening queue", queue, "Screenings need review.")
          : operationalSection("screening-queue", "Screening queue", queue),
      "The screening queue is not available for your workspace.",
    ),
  );

  const alerts = await data.monitoringAlerts();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.reviewSanctions",
      "monitoring-alerts",
      "Monitoring alerts",
      () =>
        alerts.open > 0
          ? actionRequiredSection("monitoring-alerts", "Monitoring alerts", alerts, "New or changed candidates need review.")
          : operationalSection("monitoring-alerts", "Monitoring alerts", alerts),
      "Monitoring alerts are not available for your workspace.",
    ),
  );

  const holds = await data.operationalHolds();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.viewCases",
      "operational-holds",
      "Operational holds",
      () =>
        holds.active > 0
          ? actionRequiredSection("operational-holds", "Operational holds", holds, "Active holds are blocking actions.")
          : operationalSection("operational-holds", "Operational holds", holds),
      "Operational holds are not available for your workspace.",
    ),
  );

  const provider = await data.providerHealth();
  sections.push(
    capabilityGatedSection(
      context,
      "compliance.viewCases",
      "provider-health",
      "Provider health",
      () =>
        !provider.onboardingProviderUp || provider.failedChecks > 0
          ? actionRequiredSection("provider-health", "Provider health", provider, "An onboarding provider needs attention.")
          : operationalSection("provider-health", "Provider health", provider),
      "Provider health is not available for your workspace.",
    ),
  );

  return { persona: context.persona, capabilities: context.capabilities, generatedAt: "", sections };
}

/** Pure staleness check: is the active dataset older than the threshold at `nowIso`? */
export function isDatasetStale(officialLastUpdatedIso: string | null, nowIso: string, maxAgeHours: number): boolean {
  if (!officialLastUpdatedIso) return true; // unknown age => treat as stale (fail safe)
  const updated = new Date(officialLastUpdatedIso).getTime();
  const now = new Date(nowIso).getTime();
  if (Number.isNaN(updated) || Number.isNaN(now)) return true;
  return now - updated > maxAgeHours * 3_600_000;
}

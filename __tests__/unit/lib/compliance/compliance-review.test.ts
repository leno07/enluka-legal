import { describe, it, expect } from "vitest";
import { buildComplianceWorkspaceContext } from "@/lib/compliance/compliance-context";
import {
  buildComplianceReviewViewModel,
  isDatasetStale,
  type ComplianceReviewData,
  type DatasetHealth,
} from "@/lib/compliance/compliance-review-view-model";
import {
  CLIENT_ONBOARDING_TASK_TYPES,
  taskLabel,
  isClientOnboardingTaskType,
} from "@/lib/compliance/onboarding/tasks";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

const officer = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "COLP" })!;

const healthyDataset: DatasetHealth = {
  source: "uk-sanctions-list",
  activeSnapshotId: "snap-1",
  lastRefreshedAt: "2026-07-30T00:00:00.000Z",
  officialLastUpdated: "2026-07-30T00:00:00.000Z",
  recordCount: 100,
  importStatus: "VALIDATED",
  stale: false,
};

const baseData = (over: Partial<Record<keyof ComplianceReviewData, unknown>> = {}, health = healthyDataset): ComplianceReviewData => ({
  datasetHealth: async () => health,
  screeningQueue: async () => ({ awaitingReview: 0, potentialMatches: 0, errors: 0 }),
  monitoringAlerts: async () => ({ open: 0, changedSinceClear: 0 }),
  operationalHolds: async () => ({ active: 0, blockingMatterOpening: 0 }),
  providerHealth: async () => ({ onboardingProviderUp: true, failedChecks: 0 }),
  ...(over as Partial<ComplianceReviewData>),
});

const find = (vm: { sections: readonly { id: string; availability: string; data: unknown }[] }, id: string) =>
  vm.sections.find((s) => s.id === id);

describe("compliance review view model", () => {
  it("shows a healthy dataset as operational", async () => {
    const vm = await buildComplianceReviewViewModel(officer, baseData());
    expect(find(vm, "dataset-health")?.availability).toBe("operational");
  });

  it("shows a stale dataset as degraded (a real signal, not silently trusted)", async () => {
    const vm = await buildComplianceReviewViewModel(officer, baseData({}, { ...healthyDataset, stale: true }));
    expect(find(vm, "dataset-health")?.availability).toBe("degraded");
  });

  it("flags a rejected/absent dataset as action-required", async () => {
    const vm = await buildComplianceReviewViewModel(officer, baseData({}, { ...healthyDataset, importStatus: "REJECTED", activeSnapshotId: null }));
    expect(find(vm, "dataset-health")?.availability).toBe("action-required");
  });

  it("raises action-required when screenings or holds need attention", async () => {
    const vm = await buildComplianceReviewViewModel(
      officer,
      baseData({
        screeningQueue: async () => ({ awaitingReview: 4, potentialMatches: 2, errors: 0 }),
        operationalHolds: async () => ({ active: 3, blockingMatterOpening: 1 }),
      }),
    );
    expect(find(vm, "screening-queue")?.availability).toBe("action-required");
    expect(find(vm, "operational-holds")?.availability).toBe("action-required");
  });

  it("restricts every section for a context lacking compliance capabilities", async () => {
    const noCap = { has: () => false, persona: "SYSTEM_ADMIN", capabilities: [] } as unknown as WorkspaceContext;
    const vm = await buildComplianceReviewViewModel(noCap, baseData());
    expect(vm.sections.every((s) => s.availability === "policy-restricted")).toBe(true);
  });
});

describe("dataset staleness (fail safe)", () => {
  it("treats unknown age as stale", () => {
    expect(isDatasetStale(null, "2026-07-30T00:00:00.000Z", 24)).toBe(true);
  });
  it("flags an old dataset stale and a fresh one not", () => {
    expect(isDatasetStale("2026-07-01T00:00:00.000Z", "2026-07-30T00:00:00.000Z", 24)).toBe(true);
    expect(isDatasetStale("2026-07-29T18:00:00.000Z", "2026-07-30T00:00:00.000Z", 24)).toBe(false);
  });
});

describe("client onboarding task catalogue (no confidential concepts)", () => {
  it("names process tasks only and gives friendly labels", () => {
    expect(CLIENT_ONBOARDING_TASK_TYPES).toContain("SOURCE_OF_FUNDS");
    expect(taskLabel("IDENTITY_VERIFICATION")).toMatch(/verify your identity/i);
    expect(isClientOnboardingTaskType("SANCTIONS_CANDIDATE")).toBe(false);
    expect(taskLabel("SANCTIONS_CANDIDATE")).toBe("Onboarding task");
  });
});

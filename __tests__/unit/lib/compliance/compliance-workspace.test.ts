import { describe, it, expect } from "vitest";
import { buildComplianceWorkspaceContext } from "@/lib/compliance/compliance-context";
import { buildComplianceOverviewViewModel } from "@/lib/compliance/compliance-workspace-view-model";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

const officer = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "COLP" })!;

const zeroData = {
  sanctions: async () => ({ screeningsAwaitingReview: 0, potentialMatches: 0, screeningFailures: 0, staleScreenings: 0 }),
  onboarding: async () => ({ casesAwaitingInformation: 0, identityChecksPending: 0, sourceOfFundsRequests: 0 }),
  escalationsAndBlocks: async () => ({ escalatedToMlro: 0, mattersBlockedFromOpening: 0 }),
  operations: async () => ({ providerFailures: 0, complianceReviewAgeingDays: 0 }),
};

const find = (vm: { sections: readonly { id: string; availability: string; data: unknown }[] }, id: string) =>
  vm.sections.find((s) => s.id === id);

describe("compliance overview view model", () => {
  it("shows operational sections when there is nothing outstanding", async () => {
    const vm = await buildComplianceOverviewViewModel(officer, zeroData);
    expect(find(vm, "sanctions")?.availability).toBe("operational");
    expect(find(vm, "onboarding")?.availability).toBe("operational");
  });

  it("raises action-required when potential matches or escalations exist", async () => {
    const vm = await buildComplianceOverviewViewModel(officer, {
      ...zeroData,
      sanctions: async () => ({ screeningsAwaitingReview: 3, potentialMatches: 2, screeningFailures: 0, staleScreenings: 1 }),
      escalationsAndBlocks: async () => ({ escalatedToMlro: 1, mattersBlockedFromOpening: 1 }),
    });
    expect(find(vm, "sanctions")?.availability).toBe("action-required");
    expect(find(vm, "escalations")?.availability).toBe("action-required");
  });

  it("restricts every section for a context lacking compliance capabilities", async () => {
    const noCap = { has: () => false, persona: "SYSTEM_ADMIN", capabilities: [] } as unknown as WorkspaceContext;
    const vm = await buildComplianceOverviewViewModel(noCap, zeroData);
    expect(vm.sections.every((s) => s.availability === "policy-restricted")).toBe(true);
  });
});

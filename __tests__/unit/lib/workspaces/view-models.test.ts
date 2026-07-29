import { describe, it, expect } from "vitest";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import { buildSystemAdminViewModel } from "@/lib/workspaces/system-admin/system-admin-view-model";
import { buildParalegalViewModel } from "@/lib/workspaces/paralegal/paralegal-view-model";
import { buildSolicitorViewModel } from "@/lib/workspaces/solicitor/solicitor-view-model";
import { buildPracticeAdminViewModel } from "@/lib/workspaces/practice-admin/practice-admin-view-model";
import { buildClientViewModel } from "@/lib/workspaces/client/client-view-model";
import type { InternalMatterForClient } from "@/lib/workspaces/client/client-projection";

const adminCtx = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });
const paralegalCtx = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });
const solicitorCtx = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const partnerCtx = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARTNER" });

const find = (
  vm: { sections: readonly { id: string; availability: string; data: unknown }[] },
  id: string,
) => vm.sections.find((s) => s.id === id);

describe("system administrator view model", () => {
  const data = {
    platformHealth: async () => ({
      web: "operational" as const,
      worker: "operational" as const,
      scheduler: "operational" as const,
      malwareScanner: "operational" as const,
      queueBacklog: 0,
      failedJobs: 0,
    }),
    aiGovernance: async () => ({
      killSwitchEngaged: false,
      providerMode: "fake" as const,
      providerAvailable: false,
      failedRuns: 0,
      openIncidents: 0,
    }),
    accessSummary: async () => ({ totalUsers: 12, activeUsers: 11, pendingInvites: 0 }),
  };

  it("exposes platform, AI-governance and access sections", async () => {
    const vm = await buildSystemAdminViewModel(adminCtx, data);
    expect(find(vm, "platform-health")?.availability).toBe("operational");
    expect(find(vm, "ai-governance")?.availability).toBe("operational");
    expect(find(vm, "access")?.availability).toBe("operational");
  });

  it("RESTRICTS matter oversight — administration never grants confidential access", async () => {
    const vm = await buildSystemAdminViewModel(adminCtx, data);
    const oversight = find(vm, "matter-oversight");
    expect(oversight?.availability).toBe("policy-restricted");
    expect(oversight?.data).toBeNull();
  });

  it("raises action-required when the kill switch is engaged", async () => {
    const vm = await buildSystemAdminViewModel(adminCtx, {
      ...data,
      aiGovernance: async () => ({ ...(await data.aiGovernance()), killSwitchEngaged: true }),
    });
    expect(find(vm, "ai-governance")?.availability).toBe("action-required");
  });
});

describe("paralegal view model", () => {
  const data = {
    workload: async () => ({
      tasksDueToday: 3,
      overdueTasks: 0,
      documentsAwaitingClassification: 0,
      datesAwaitingValidation: 0,
      draftsAwaitingSolicitor: 2,
      timeNotYetRecorded: 1,
    }),
  };

  it("offers AI preparation but RESTRICTS high-risk approvals", async () => {
    const vm = await buildParalegalViewModel(paralegalCtx, data);
    expect(find(vm, "ai-preparation")?.availability).toBe("operational");
    expect(find(vm, "high-risk-approval")?.availability).toBe("policy-restricted");
  });
});

describe("solicitor view model", () => {
  it("makes high-risk AI review available to a solicitor", async () => {
    const vm = await buildSolicitorViewModel(solicitorCtx, {
      decisions: async () => ({
        deadlinesToConfirm: 1,
        conflictCandidatesToClear: 0,
        highRiskAiAwaitingReview: 2,
        communicationsAwaitingApproval: 0,
        draftsAwaitingReview: 1,
        mattersWithoutRecentUpdate: 0,
        unrecordedBillableActivity: 0,
      }),
    });
    const review = find(vm, "high-risk-review");
    expect(review?.availability).toBe("action-required");
  });
});

describe("practice administrator view model", () => {
  it("exposes firm, AI and financial operations to a partner", async () => {
    const vm = await buildPracticeAdminViewModel(partnerCtx, {
      firmOperations: async () => ({
        mattersRequiringIntervention: 0,
        overdueWork: 0,
        unconfirmedDeadlines: 0,
        inactiveMatters: 0,
        clientUpdatesOverdue: 0,
        failedBundles: 0,
        scanFailures: 0,
        serviceLevelExceptions: 0,
      }),
      aiOperations: async () => ({
        highRiskAwaitingReview: 0,
        rejectionRate: 0,
        citationFailures: 0,
        failedPrompts: 0,
        openIncidents: 0,
        killSwitchEngaged: false,
      }),
      financialExceptions: async () => ({ wipOverThreshold: 0, agedUnbilled: 0 }),
    });
    expect(find(vm, "firm-operations")?.availability).toBe("operational");
    expect(find(vm, "ai-operations")?.availability).toBe("operational");
    expect(find(vm, "financial-exceptions")?.availability).toBe("operational");
  });

  it("restricts firm operations for a non-practice-admin persona", async () => {
    const vm = await buildPracticeAdminViewModel(solicitorCtx, {
      firmOperations: async () => ({
        mattersRequiringIntervention: 5,
        overdueWork: 0,
        unconfirmedDeadlines: 0,
        inactiveMatters: 0,
        clientUpdatesOverdue: 0,
        failedBundles: 0,
        scanFailures: 0,
        serviceLevelExceptions: 0,
      }),
      aiOperations: async () => ({
        highRiskAwaitingReview: 0,
        rejectionRate: 0,
        citationFailures: 0,
        failedPrompts: 0,
        openIncidents: 0,
        killSwitchEngaged: false,
      }),
      financialExceptions: async () => ({ wipOverThreshold: 0, agedUnbilled: 0 }),
    });
    expect(find(vm, "firm-operations")?.availability).toBe("policy-restricted");
  });
});

describe("client view model", () => {
  const internal: InternalMatterForClient = {
    id: "m1",
    reference: "ENL-1",
    title: "Matter",
    clientFacingStage: "In progress",
    internalNotes: [{ body: "secret strategy" }],
    updates: [{ id: "u1", summary: "We filed.", approvedAt: "2026-07-20T10:00:00.000Z", portalApproved: true }],
    actions: [{ id: "a1", label: "Upload ID", completed: false, portalVisible: true }],
  };

  it("restricts the whole workspace for an internal persona", async () => {
    const vm = await buildClientViewModel(solicitorCtx, { matters: async () => [internal] });
    expect(vm.sections.every((s) => s.availability === "policy-restricted")).toBe(true);
  });

  it("builds safe projections for a client and never leaks internal notes", async () => {
    const clientCtx = buildWorkspaceContext({ firmId: "f", userId: "u", role: "CLIENT" });
    const vm = await buildClientViewModel(clientCtx, { matters: async () => [internal] });
    expect(find(vm, "my-matters")?.availability).toBe("operational");
    expect(find(vm, "actions")?.availability).toBe("action-required");
    expect(JSON.stringify(vm)).not.toContain("secret strategy");
  });
});

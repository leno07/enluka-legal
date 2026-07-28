import { describe, it, expect } from "vitest";
import type { TenantContext } from "@/lib/tenant-context";
import { runAi, type AiStore } from "@/lib/ai/run-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import { GROUNDED_CONTEXT, FIXTURE_FIRM } from "@/lib/ai/evaluation/fixtures";

const noopStore: AiStore = { async createRun() { return { id: "r" }; }, async completeRun() { return { artifactId: "a" }; }, async failRun() {}, async recordIncident() {} };
const deps = () => ({ gateway: createDefaultGateway(), store: noopStore, isPrivateMatterAiEnabled: () => true, killSwitch: () => false });
const tenant = (role: TenantContext["role"]): TenantContext => ({ firmId: FIXTURE_FIRM, userId: "u", role });

describe("Client update draft (3K)", () => {
  it("produces a source-linked, review-required draft with omissions for a senior role", async () => {
    const res = await runAi(deps(), { tenant: tenant("SOLICITOR"), task: "CLIENT_UPDATE_DRAFT", promptKey: "client_update_draft_v1", input: { matterId: "m1" }, context: GROUNDED_CONTEXT, matterId: "m1" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const o = res.value.output as { draft: string; omissions: string[] };
      expect(res.value.reviewState).toBe("REVIEW_REQUIRED");
      expect(res.value.risk).toBe("MEDIUM");
      expect(o.draft.length).toBeGreaterThan(0);
      expect(o.omissions.length).toBeGreaterThan(0); // deliberate omissions are surfaced
      expect(res.value.citations.length).toBeGreaterThan(0);
    }
  });

  it("is denied for a junior role (senior reviewers only)", async () => {
    const res = await runAi(deps(), { tenant: tenant("PARALEGAL"), task: "CLIENT_UPDATE_DRAFT", promptKey: "client_update_draft_v1", input: { matterId: "m1" }, context: GROUNDED_CONTEXT, matterId: "m1" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("POLICY_DENIED");
  });
});

describe("Billing narrative (3L)", () => {
  it("produces a HIGH-risk, review-required narrative with a basis and citations", async () => {
    const res = await runAi(deps(), { tenant: tenant("SOLICITOR"), task: "BILLING_PROPOSAL", promptKey: "billing_narrative_v1", input: { matterId: "m1" }, context: GROUNDED_CONTEXT, matterId: "m1" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const o = res.value.output as { narrative: string; basis: string[] };
      expect(res.value.risk).toBe("HIGH");
      expect(res.value.reviewState).toBe("REVIEW_REQUIRED");
      expect(o.narrative.length).toBeGreaterThan(0);
      expect(res.value.citations.length).toBeGreaterThan(0);
    }
  });

  it("is denied for a junior role (finance-capable roles only)", async () => {
    const res = await runAi(deps(), { tenant: tenant("PARALEGAL"), task: "BILLING_PROPOSAL", promptKey: "billing_narrative_v1", input: { matterId: "m1" }, context: GROUNDED_CONTEXT, matterId: "m1" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("POLICY_DENIED");
  });
});

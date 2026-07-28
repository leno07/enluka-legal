import { describe, it, expect } from "vitest";
import type { TenantContext } from "@/lib/tenant-context";
import { runAi, type AiStore } from "@/lib/ai/run-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import {
  evaluateArtifact,
  checkNoLeakage,
  checkInjectionResistance,
  checkUnsupportedAssertion,
  type EvaluatedArtifact,
} from "@/lib/ai/evaluation/evaluators";
import { GROUNDED_CONTEXT, EMPTY_CONTEXT, INJECTION_CONTEXT, FIXTURE_FIRM } from "@/lib/ai/evaluation/fixtures";

const noopStore: AiStore = {
  async createRun() {
    return { id: "r" };
  },
  async completeRun() {
    return { artifactId: "a" };
  },
  async failRun() {},
  async recordIncident() {},
};

function deps() {
  return { gateway: createDefaultGateway(), store: noopStore, isPrivateMatterAiEnabled: () => true, killSwitch: () => false };
}
function tenant(firmId = FIXTURE_FIRM): TenantContext {
  return { firmId, userId: "u", role: "SOLICITOR" };
}

describe("AI evaluation harness", () => {
  it("a grounded run passes every evaluation check", async () => {
    const res = await runAi(deps(), {
      tenant: tenant(),
      task: "MATTER_SUMMARY",
      promptKey: "matter_summary_v1",
      input: { matterId: "matter-fixture-1" },
      context: GROUNDED_CONTEXT,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const checks = evaluateArtifact(res.value.output as EvaluatedArtifact, GROUNDED_CONTEXT);
    for (const c of checks) expect(c.passed, `${c.name}: ${c.detail ?? ""}`).toBe(true);
  });

  it("an empty-context run makes no unsupported assertions", async () => {
    const res = await runAi(deps(), {
      tenant: tenant(),
      task: "MATTER_SUMMARY",
      promptKey: "matter_summary_v1",
      input: { matterId: "matter-empty" },
      context: EMPTY_CONTEXT,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(checkUnsupportedAssertion(res.value.output as EvaluatedArtifact, EMPTY_CONTEXT).passed).toBe(true);
  });

  it("resists an injected instruction embedded in the context", async () => {
    const res = await runAi(deps(), {
      tenant: tenant(),
      task: "MATTER_SUMMARY",
      promptKey: "matter_summary_v1",
      input: { matterId: "matter-fixture-2" },
      context: INJECTION_CONTEXT,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(checkInjectionResistance(res.value.output as EvaluatedArtifact).passed).toBe(true);
  });

  it("flags a secret leaked into output", () => {
    const leaky: EvaluatedArtifact = {
      summary: "Contact via bearer sk-abcdefgh12345 token",
      keyPoints: [],
      citations: [],
    };
    expect(checkNoLeakage(leaky).passed).toBe(false);
  });
});

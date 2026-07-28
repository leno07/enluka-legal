import { describe, it, expect } from "vitest";
import type { TenantContext } from "@/lib/tenant-context";
import { runAi, type AiStore } from "@/lib/ai/run-service";
import { ModelGateway, type AiProvider } from "@/lib/ai/model-gateway";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import type { AiModelRequest, AiModelResponse } from "@/lib/ai/contracts";
import { GROUNDED_CONTEXT, FIXTURE_FIRM } from "@/lib/ai/evaluation/fixtures";

/* eslint-disable @typescript-eslint/no-explicit-any */

function tenant(over: Partial<TenantContext> = {}): TenantContext {
  return { firmId: FIXTURE_FIRM, userId: "user-1", role: "SOLICITOR", ...over };
}

function makeStore() {
  const calls = { createRun: 0, completeRun: 0, failRun: 0, incidents: [] as string[] };
  const store: AiStore = {
    async createRun() {
      calls.createRun++;
      return { id: "run-1" };
    },
    async completeRun() {
      calls.completeRun++;
      return { artifactId: "artifact-1" };
    },
    async failRun() {
      calls.failRun++;
    },
    async recordIncident(i) {
      calls.incidents.push(i.type);
    },
  };
  return { store, calls };
}

function baseDeps(store: AiStore, gateway = createDefaultGateway(), extra: Partial<Parameters<typeof runAi>[0]> = {}) {
  return {
    gateway,
    store,
    isPrivateMatterAiEnabled: () => true,
    killSwitch: () => false,
    ...extra,
  };
}

class StubProvider implements AiProvider {
  readonly key = "anthropic";
  constructor(private readonly fn: (r: AiModelRequest<unknown>) => AiModelResponse<unknown>) {}
  async invoke(request: AiModelRequest<unknown>): Promise<AiModelResponse<any>> {
    return this.fn(request);
  }
}

const request = {
  task: "MATTER_SUMMARY" as const,
  promptKey: "matter_summary_v1",
  input: { matterId: "matter-fixture-1" },
  context: GROUNDED_CONTEXT,
  matterId: "matter-fixture-1",
};

describe("runAi — happy path", () => {
  it("produces a review-required, source-linked artifact and completes the run", async () => {
    const { store, calls } = makeStore();
    const res = await runAi(baseDeps(store), { tenant: tenant(), ...request });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.reviewState).toBe("REVIEW_REQUIRED");
      expect(res.value.artifactId).toBe("artifact-1");
      expect(res.value.citations.length).toBeGreaterThan(0);
      expect(res.value.provenance.promptKey).toBe("matter_summary_v1");
    }
    expect(calls.createRun).toBe(1);
    expect(calls.completeRun).toBe(1);
    expect(calls.failRun).toBe(0);
  });
});

describe("runAi — governance gates", () => {
  it("refuses when the kill switch is engaged and records an incident", async () => {
    const { store, calls } = makeStore();
    const res = await runAi(baseDeps(store, createDefaultGateway(), { killSwitch: () => true }), { tenant: tenant(), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("KILL_SWITCH");
    expect(calls.createRun).toBe(0);
    expect(calls.incidents).toContain("KILL_SWITCH");
  });

  it("refuses when Private Matter AI is disabled", async () => {
    const { store } = makeStore();
    const res = await runAi(baseDeps(store, createDefaultGateway(), { isPrivateMatterAiEnabled: () => false }), { tenant: tenant(), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("FEATURE_DISABLED");
  });

  it("denies an unauthorised role via policy and records an incident", async () => {
    const { store, calls } = makeStore();
    const res = await runAi(baseDeps(store), { tenant: tenant({ role: "CLIENT" }), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("POLICY_DENIED");
    expect(calls.createRun).toBe(0);
    expect(calls.incidents).toContain("POLICY_DENIED");
  });

  it("rejects an unapproved model for the task", async () => {
    const { store } = makeStore();
    const res = await runAi(baseDeps(store), { tenant: tenant(), ...request, requestedModel: "high-accuracy-private" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("POLICY_DENIED");
  });

  it("refuses a non-executable (registered-only) prompt", async () => {
    const { store } = makeStore();
    const res = await runAi(baseDeps(store), {
      tenant: tenant(),
      task: "DOCUMENT_SUMMARY",
      promptKey: "document_summary_v1",
      input: { documentId: "d", documentVersionId: "v" },
      context: [],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("FEATURE_DISABLED");
  });

  it("rejects an invalid input payload", async () => {
    const { store } = makeStore();
    const res = await runAi(baseDeps(store), { tenant: tenant(), ...request, input: { notMatter: 1 } });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
  });

  it("enforces the context character budget before creating a run", async () => {
    const { store, calls } = makeStore();
    const huge = [{ ...GROUNDED_CONTEXT[0], text: "x".repeat(90_000) }];
    const res = await runAi(baseDeps(store), { tenant: tenant(), ...request, context: huge });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("BUDGET_EXCEEDED");
    expect(calls.createRun).toBe(0);
    expect(calls.incidents).toContain("BUDGET_EXCEEDED");
  });

  it("refuses context that belongs to another firm", async () => {
    const { store, calls } = makeStore();
    const foreign = [{ ...GROUNDED_CONTEXT[0], firmId: "another-firm" }];
    const res = await runAi(baseDeps(store), { tenant: tenant(), ...request, context: foreign });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("FORBIDDEN");
    expect(calls.incidents).toContain("CITATION_REJECTED");
  });
});

describe("runAi — model/output failures", () => {
  it("fails the run and records an incident on provider failure", async () => {
    const { store, calls } = makeStore();
    const gateway = new ModelGateway([
      new StubProvider(() => {
        throw new Error("boom");
      }),
    ]);
    const res = await runAi(baseDeps(store, gateway), { tenant: tenant(), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("PROVIDER_FAILURE");
    expect(calls.failRun).toBe(1);
    expect(calls.incidents).toContain("PROVIDER_FAILURE");
  });

  it("rejects output that does not match the schema", async () => {
    const { store, calls } = makeStore();
    const gateway = new ModelGateway([
      new StubProvider(() => ({
        provider: "stub",
        model: "m",
        output: { unexpected: true },
        citations: [],
        inputTokens: 1,
        outputTokens: 1,
        latencyMs: 1,
      })),
    ]);
    const res = await runAi(baseDeps(store, gateway), { tenant: tenant(), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_OUTPUT");
    expect(calls.incidents).toContain("SCHEMA_INVALID");
  });

  it("rejects a citation outside the authorised scope", async () => {
    const { store, calls } = makeStore();
    const gateway = new ModelGateway([
      new StubProvider(() => ({
        provider: "stub",
        model: "m",
        output: {
          summary: "Summary.",
          keyPoints: [],
          openQuestions: [],
          citations: [{ documentId: "outside", documentVersionId: "outside", sourceTitle: "X", locator: "p1" }],
        },
        citations: [],
        inputTokens: 1,
        outputTokens: 1,
        latencyMs: 1,
      })),
    ]);
    const res = await runAi(baseDeps(store, gateway), { tenant: tenant(), ...request });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CITATION_REJECTED");
    expect(calls.incidents).toContain("CITATION_REJECTED");
  });
});

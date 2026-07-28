import { describe, it, expect } from "vitest";
import { ModelGateway, DeterministicFakeProvider, type AiProvider } from "@/lib/ai/model-gateway";
import type { AiModelRequest } from "@/lib/ai/contracts";
import type { TenantContext } from "@/lib/tenant-context";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "f1", userId: "u1", role: "SOLICITOR" };

function req(modelKey: string, timeoutMs = 5000): AiModelRequest<unknown> {
  return {
    task: "MATTER_SUMMARY",
    promptKey: "matter_summary_v1",
    promptVersion: 1,
    modelKey,
    tenant,
    input: {},
    context: [],
    maxOutputTokens: 100,
    timeoutMs,
  };
}

describe("ModelGateway", () => {
  it("denies a model that is not in the approved catalogue", async () => {
    const gateway = new ModelGateway([new DeterministicFakeProvider(() => ({ output: {} }))]);
    const res = await gateway.invoke(req("not-approved"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("POLICY_DENIED");
  });

  it("reports the provider unavailable when no adapter is registered", async () => {
    const gateway = new ModelGateway([]);
    const res = await gateway.invoke(req("balanced-private"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("DEPENDENCY_UNAVAILABLE");
  });

  it("succeeds against the deterministic fake provider", async () => {
    const gateway = new ModelGateway([new DeterministicFakeProvider(() => ({ output: { ok: true } }))]);
    const res = await gateway.invoke(req("balanced-private"));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.provider).toBe("deterministic-fake");
  });

  it("times out and returns a sanitised failure without leaking provider detail", async () => {
    const hanging: AiProvider = {
      key: "anthropic",
      invoke: (_r, _m, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
        }) as Promise<any>,
    };
    const gateway = new ModelGateway([hanging]);
    const res = await gateway.invoke(req("balanced-private", 5));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("PROVIDER_FAILURE");
      expect(res.error.details?.category).toBe("TIMEOUT");
      expect(res.error.message).not.toMatch(/abort/i);
    }
  });
});

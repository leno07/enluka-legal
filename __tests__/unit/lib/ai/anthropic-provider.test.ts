import { describe, it, expect } from "vitest";
import { AnthropicProvider, type AnthropicMessagesClient } from "@/lib/ai/anthropic-provider";
import { ModelGateway } from "@/lib/ai/model-gateway";
import type { AiModelRequest } from "@/lib/ai/contracts";
import type { TenantContext } from "@/lib/tenant-context";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "f", userId: "u", role: "SOLICITOR" };

function req(): AiModelRequest<unknown> {
  return {
    task: "MATTER_SUMMARY",
    promptKey: "matter_summary_v1",
    promptVersion: 1,
    modelKey: "balanced-private",
    tenant,
    input: { matterId: "m" },
    context: [],
    maxOutputTokens: 500,
    timeoutMs: 5000,
  };
}

function fakeClient(reply: string): AnthropicMessagesClient {
  return {
    messages: {
      create: async () => ({
        id: "msg_1",
        content: [{ type: "text", text: reply }],
        usage: { input_tokens: 10, output_tokens: 20 },
      }),
    },
  };
}

describe("AnthropicProvider (injected client, no network)", () => {
  it("parses a JSON reply and extracts citations", async () => {
    const reply = JSON.stringify({
      summary: "s",
      citations: [{ documentId: "d1", documentVersionId: "v1", sourceTitle: "Doc", locator: "chunk-1" }],
    });
    const provider = new AnthropicProvider(fakeClient(reply));
    const res = await provider.invoke(req(), "claude-x", new AbortController().signal);
    expect((res.output as any).summary).toBe("s");
    expect(res.citations).toHaveLength(1);
    expect(res.inputTokens).toBe(10);
    expect(res.provider).toBe("anthropic");
  });

  it("handles a markdown-fenced JSON reply", async () => {
    const provider = new AnthropicProvider(fakeClient("```json\n{\"summary\":\"ok\",\"citations\":[]}\n```"));
    const res = await provider.invoke(req(), "claude-x", new AbortController().signal);
    expect((res.output as any).summary).toBe("ok");
  });

  it("surfaces an empty response through the gateway as a sanitised failure", async () => {
    const emptyClient: AnthropicMessagesClient = {
      messages: { create: async () => ({ content: [] }) },
    };
    const gateway = new ModelGateway([new AnthropicProvider(emptyClient)]);
    const res = await gateway.invoke(req());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("PROVIDER_FAILURE");
      // No raw provider detail leaks in the message.
      expect(res.error.message).not.toMatch(/EMPTY_MODEL_RESPONSE/);
    }
  });
});

import { anthropic } from "@/lib/anthropic";
import type { AiModelRequest, AiModelResponse, SourceCitation } from "./contracts";
import { getPrompt } from "./prompt-registry";
import type { AiProvider } from "./model-gateway";

/**
 * Anthropic adapter behind the provider-neutral gateway contract. The domain
 * never imports this directly — only the gateway does. It builds the message from
 * the governed prompt body plus the permission-filtered context, and asks for a
 * strict JSON object. Registered for a later milestone; the default gateway in
 * Milestone 3A executes against the deterministic fake provider, so no live model
 * call happens while capability flags are OFF.
 */
export class AnthropicProvider implements AiProvider {
  readonly key = "anthropic";

  async invoke<TInput, TOutput>(
    request: AiModelRequest<TInput>,
    providerModel: string,
    signal: AbortSignal,
  ): Promise<AiModelResponse<TOutput>> {
    const prompt = getPrompt(request.promptKey);
    const started = Date.now();

    const contextBlock = request.context
      .map(
        (c) =>
          `<source documentId="${c.documentId}" documentVersionId="${c.documentVersionId}" locator="${c.locator}" title="${c.title}">\n${c.text}\n</source>`,
      )
      .join("\n\n");

    const message = await anthropic.messages.create(
      {
        model: providerModel,
        max_tokens: request.maxOutputTokens,
        system: prompt?.body ?? "Answer only from the supplied sources and return strict JSON.",
        messages: [
          {
            role: "user",
            content: `AUTHORISED SOURCES:\n${contextBlock}\n\nTASK INPUT (JSON):\n${JSON.stringify(request.input)}\n\nReturn only a JSON object.`,
          },
        ],
      },
      { signal },
    );

    const textBlock = message.content.find((c) => c.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("EMPTY_MODEL_RESPONSE");
    }
    let json = textBlock.text.trim();
    if (json.startsWith("```")) {
      json = json.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
    }
    const output = JSON.parse(json) as TOutput;
    const citations = extractCitations(output);

    return {
      provider: this.key,
      model: providerModel,
      output,
      citations,
      inputTokens: message.usage?.input_tokens ?? 0,
      outputTokens: message.usage?.output_tokens ?? 0,
      latencyMs: Math.max(1, Date.now() - started),
      providerRequestId: message.id,
    };
  }
}

function extractCitations(output: unknown): readonly SourceCitation[] {
  if (output && typeof output === "object" && "citations" in output) {
    const raw = (output as { citations: unknown }).citations;
    if (Array.isArray(raw)) return raw as SourceCitation[];
  }
  return [];
}

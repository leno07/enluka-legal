import { anthropic } from "@/lib/anthropic";
import type { AiModelRequest, AiModelResponse, SourceCitation } from "./contracts";
import { getPrompt } from "./prompt-registry";
import type { AiProvider } from "./model-gateway";

/** The minimal slice of the Anthropic client this adapter uses. Injectable for tests. */
export interface AnthropicMessagesClient {
  messages: {
    create(
      body: {
        model: string;
        max_tokens: number;
        system?: string;
        messages: { role: "user"; content: string }[];
      },
      options?: { signal?: AbortSignal },
    ): Promise<{
      id?: string;
      content: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    }>;
  };
}

/**
 * Anthropic adapter behind the provider-neutral gateway contract. The domain
 * never imports this directly — only the gateway does. It builds the message from
 * the governed prompt body plus the permission-filtered context, and asks for a
 * strict JSON object. The default gateway executes against the deterministic fake
 * provider unless a live provider mode is explicitly configured, so no live model
 * call happens while AI is OFF.
 */
export class AnthropicProvider implements AiProvider {
  readonly key = "anthropic";

  constructor(private readonly client: AnthropicMessagesClient = anthropic) {}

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

    const message = await this.client.messages.create(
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
    if (!textBlock || typeof textBlock.text !== "string") {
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

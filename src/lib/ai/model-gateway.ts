import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import type { AiModelRequest, AiModelResponse } from "./contracts";
import { getApprovedModel } from "./model-catalogue";

/**
 * Provider-neutral model gateway. All provider SDK calls live behind an
 * AiProvider adapter; the domain depends only on this gateway. The gateway
 * enforces model approval, timeout/cancellation and sanitised provider errors,
 * and never leaks raw provider error text.
 */
export interface AiProvider {
  readonly key: string;
  invoke<TInput, TOutput>(
    request: AiModelRequest<TInput>,
    providerModel: string,
    signal: AbortSignal,
  ): Promise<AiModelResponse<TOutput>>;
}

export class ModelGateway {
  private readonly providers: ReadonlyMap<string, AiProvider>;

  constructor(providers: readonly AiProvider[]) {
    this.providers = new Map(providers.map((p) => [p.key, p]));
  }

  async invoke<TInput, TOutput>(
    request: AiModelRequest<TInput>,
  ): Promise<Result<AiModelResponse<TOutput>, AiError>> {
    const approved = getApprovedModel(request.modelKey);
    if (!approved) {
      return failure(aiError("POLICY_DENIED", "The requested model is not approved."));
    }

    const provider = this.providers.get(approved.providerKey);
    if (!provider) {
      return failure(
        aiError("DEPENDENCY_UNAVAILABLE", "The approved AI provider is unavailable.", true),
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs);
    try {
      const response = await provider.invoke<TInput, TOutput>(
        request,
        approved.providerModel,
        controller.signal,
      );
      return success(response);
    } catch (error: unknown) {
      const timedOut = controller.signal.aborted;
      return failure(
        aiError(
          "PROVIDER_FAILURE",
          timedOut
            ? "The AI request timed out before completion."
            : "The AI provider could not complete the request.",
          true,
          { category: timedOut ? "TIMEOUT" : sanitiseErrorCategory(error) },
        ),
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

function sanitiseErrorCategory(error: unknown): string {
  if (error instanceof Error && error.name.trim().length > 0) {
    return error.name.slice(0, 40).toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  }
  return "UNKNOWN_PROVIDER_ERROR";
}

/**
 * Deterministic fake provider for tests and for non-production when no real
 * provider is configured. It never calls a network and returns a stable shape.
 */
export class DeterministicFakeProvider implements AiProvider {
  readonly key = "anthropic"; // stands in for the approved provider key in tests/dev

  constructor(
    private readonly responseFactory: (request: AiModelRequest<unknown>) => {
      output: unknown;
      citations?: AiModelResponse<unknown>["citations"];
    },
  ) {}

  async invoke<TInput, TOutput>(
    request: AiModelRequest<TInput>,
    providerModel: string,
    signal: AbortSignal,
  ): Promise<AiModelResponse<TOutput>> {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    const started = Date.now();
    const produced = this.responseFactory(request as AiModelRequest<unknown>);
    return {
      provider: "deterministic-fake",
      model: providerModel,
      output: produced.output as TOutput,
      citations: produced.citations ?? [],
      inputTokens: 12,
      outputTokens: 24,
      latencyMs: Math.max(1, Date.now() - started),
      providerRequestId: "fake-request",
    };
  }
}

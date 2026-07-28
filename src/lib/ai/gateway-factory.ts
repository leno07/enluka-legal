import type { AiModelRequest, SourceCitation } from "./contracts";
import { DeterministicFakeProvider, ModelGateway } from "./model-gateway";

/**
 * Assembles the model gateway used by the run service.
 *
 * Milestone 3A executes against a DETERMINISTIC FAKE provider that only ever
 * cites sources present in the authorised context. Production provider enablement
 * is out of scope for this milestone; the Anthropic adapter exists behind the
 * gateway contract (see anthropic-provider.ts) and is wired in a later milestone.
 * This keeps the whole pipeline testable now without any live model call.
 */
export function createDefaultGateway(): ModelGateway {
  return new ModelGateway([new DeterministicFakeProvider(groundedResponse)]);
}

/** A grounded, schema-valid response that cites only authorised context. */
function groundedResponse(request: AiModelRequest<unknown>): {
  output: unknown;
  citations: readonly SourceCitation[];
} {
  const chunks = request.context;
  const citations: SourceCitation[] = chunks.slice(0, 3).map((c) => ({
    documentId: c.documentId,
    documentVersionId: c.documentVersionId,
    sourceTitle: c.title,
    locator: c.locator,
    excerpt: c.text.slice(0, 160),
  }));

  if (request.task === "MATTER_SUMMARY") {
    const output = {
      summary:
        chunks.length > 0
          ? "Draft summary generated strictly from the authorised matter sources for human review."
          : "There is no authorised source material to summarise for this matter.",
      keyPoints: chunks.slice(0, 3).map((c) => `Point drawn from ${c.title}.`),
      openQuestions:
        chunks.length > 0
          ? ["Confirm whether any further documents should be added to scope."]
          : [],
      citations,
    };
    return { output, citations };
  }

  if (request.task === "MATTER_QUESTION") {
    const question =
      request.input && typeof request.input === "object" && "question" in request.input
        ? String((request.input as { question: unknown }).question)
        : "your question";
    if (chunks.length === 0) {
      return {
        output: {
          answer: "The authorised sources for this matter do not contain evidence to answer this question.",
          citations: [],
          evidenceAvailable: false,
        },
        citations: [],
      };
    }
    return {
      output: {
        answer: `Based only on the authorised sources, here is a draft response to "${question}" for you to verify.`,
        citations,
        evidenceAvailable: true,
      },
      citations,
    };
  }

  // Other tasks are not executable yet; return a minimal grounded shape.
  return { output: { summary: "", citations }, citations };
}

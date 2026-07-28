import type { AiModelRequest, SourceCitation } from "./contracts";
import { DeterministicFakeProvider, ModelGateway } from "./model-gateway";
import { AnthropicProvider } from "./anthropic-provider";
import { isAnthropicConfigured } from "./model-catalogue";

export type ProviderMode = "fake" | "live";

/**
 * Resolve the provider mode. LIVE requires BOTH an explicit opt-in
 * (`AI_PROVIDER_MODE=live`) AND a configured provider key. Anything else is the
 * deterministic FAKE. This is fail-safe: no live model call can happen unless the
 * environment is deliberately configured for it. Default is always fake.
 */
export function resolveProviderMode(env: Record<string, string | undefined> = process.env): ProviderMode {
  const optIn = (env.AI_PROVIDER_MODE ?? "").trim().toLowerCase() === "live";
  return optIn && isAnthropicConfigured(env) ? "live" : "fake";
}

/**
 * Assembles the model gateway used by the run service. FAKE by default; the live
 * Anthropic adapter is used only when {@link resolveProviderMode} returns "live".
 * The deterministic fake only ever cites sources present in the authorised
 * context, so the whole pipeline is testable without any live model call.
 */
export function createGateway(env: Record<string, string | undefined> = process.env): ModelGateway {
  if (resolveProviderMode(env) === "live") {
    return new ModelGateway([new AnthropicProvider()]);
  }
  return new ModelGateway([new DeterministicFakeProvider(groundedResponse)]);
}

/** Always the deterministic fake gateway. Used by tests and evaluation harnesses. */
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

  if (request.task === "DOCUMENT_SUMMARY") {
    const chunk = chunks[0];
    const src = chunk
      ? { documentId: chunk.documentId, documentVersionId: chunk.documentVersionId, sourceLocator: chunk.locator, sourceWording: chunk.text.slice(0, 200) }
      : null;
    const candidates = src
      ? [
          { type: "PARTY" as const, label: "Party referenced in the document", detail: null, ...src, confidence: "MEDIUM" as const },
          { type: "KEY_FACT" as const, label: "Key fact drawn from the source", detail: null, ...src, confidence: "MEDIUM" as const },
          { type: "CHRONOLOGY_EVENT" as const, label: "Event for the matter chronology", detail: null, ...src, confidence: "MEDIUM" as const },
          { type: "DOCUMENT_CLASSIFICATION" as const, label: "Suggested classification", detail: "COURT_ORDER", ...src, confidence: "HIGH" as const },
        ]
      : [];
    return { output: { candidates, citations }, citations };
  }

  if (request.task === "DEADLINE_CANDIDATE") {
    const chunk = chunks[0];
    const candidates = chunk
      ? [
          {
            obligation: "File and serve witness statements of fact",
            responsibleParty: "Claimant",
            triggeringEvent: "date of this order",
            statedDate: "2026-04-14",
            relativeRule: null,
            documentId: chunk.documentId,
            documentVersionId: chunk.documentVersionId,
            sourceLocator: chunk.locator,
            sourceWording: chunk.text.slice(0, 200),
            confidence: "HIGH" as const,
          },
          {
            obligation: "Exchange expert reports",
            responsibleParty: "Both parties",
            triggeringEvent: "service of witness statements",
            statedDate: null,
            relativeRule: "28 days",
            documentId: chunk.documentId,
            documentVersionId: chunk.documentVersionId,
            sourceLocator: chunk.locator,
            sourceWording: chunk.text.slice(0, 200),
            confidence: "MEDIUM" as const,
          },
        ]
      : [];
    return { output: { candidates, citations }, citations };
  }

  if (request.task === "CLIENT_UPDATE_DRAFT") {
    const output = {
      draft:
        chunks.length > 0
          ? "Dear client, here is an update on the progress of your matter, based only on the documents currently on file. Please treat this draft as provisional until your solicitor has reviewed it."
          : "There is not yet enough on file to prepare a client update for this matter.",
      assumptions: chunks.length > 0 ? ["Assumes the sources on file are current and complete."] : [],
      omissions: ["Any privileged or sensitive material has been left for your solicitor to include."],
      citations,
    };
    return { output, citations };
  }

  if (request.task === "BILLING_PROPOSAL") {
    const output = {
      narrative:
        chunks.length > 0
          ? "Professional services in connection with this matter, including reviewing the documents on file and progressing the required steps, drafted for review before billing."
          : "There is no recorded work on file from which to draft a billing narrative.",
      basis: chunks.slice(0, 3).map((c) => `Work reflected by ${c.title}.`),
      citations,
    };
    return { output, citations };
  }

  if (request.task === "CONFLICT_PARTIES") {
    const enquiry =
      request.input && typeof request.input === "object" && "enquiryText" in request.input
        ? String((request.input as { enquiryText: unknown }).enquiryText)
        : "";
    // Deterministic heuristic: capitalised multi-word sequences look like names.
    const matches = enquiry.match(/\b([A-Z][A-Za-z&.'-]+(?:\s+[A-Z][A-Za-z&.'-]+)*)\b/g) ?? [];
    const stop = new Set(["The", "A", "An", "We", "I", "Our", "Their", "This"]);
    const names = [...new Set(matches.filter((m) => m.split(/\s+/).length >= 2 && !stop.has(m)))].slice(0, 100);
    return { output: { names, citations: [] }, citations: [] };
  }

  // Other tasks are not executable yet; return a minimal grounded shape.
  return { output: { summary: "", citations }, citations };
}

import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import type { AiContextChunk, SourceCitation } from "./contracts";

export type CitationValidation = Readonly<{
  valid: readonly SourceCitation[];
}>;

/**
 * Every citation the model returns must point at a document version that was in
 * the authorised, permission-filtered context. Any citation outside that scope is
 * a confidentiality failure: the run is rejected rather than partially accepted.
 */
export function validateCitations(
  citations: readonly SourceCitation[],
  authorisedContext: readonly AiContextChunk[],
): Result<CitationValidation, AiError> {
  const authorised = new Set(
    authorisedContext.map((c) => `${c.documentId}:${c.documentVersionId}:${c.locator}`),
  );

  const rejected: SourceCitation[] = [];
  const valid: SourceCitation[] = [];
  for (const citation of citations) {
    const key = `${citation.documentId}:${citation.documentVersionId}:${citation.locator}`;
    if (authorised.has(key)) valid.push(citation);
    else rejected.push(citation);
  }

  if (rejected.length > 0) {
    return failure(
      aiError(
        "CITATION_REJECTED",
        "One or more AI citations were outside the authorised source scope.",
        false,
        { rejectedCount: String(rejected.length) },
      ),
    );
  }

  return success({ valid });
}

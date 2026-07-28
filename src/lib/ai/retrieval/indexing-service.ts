import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "../domain-error";
import { failure, success, type Result } from "../result";
import { chunkText } from "./chunker";

/**
 * Indexes an ACTIVE document version's extracted text into permission-filtered
 * chunks for source-grounded retrieval. Firm-scoped and idempotent per version
 * (re-indexing replaces prior chunks in one transaction).
 *
 * Text EXTRACTION (download from storage + parse) is a pluggable connector,
 * deferred to a later milestone. This service takes already-extracted text so the
 * index and retrieval can be exercised without a live storage/parse dependency.
 * The document version must belong to the caller's firm, or indexing is refused.
 */
export interface DocumentTextSource {
  /** Return extracted plain text for a document version, or null if unavailable. */
  getText(documentVersionId: string): Promise<string | null>;
}

export type IndexDocumentVersionInput = Readonly<{
  documentId: string;
  documentVersionId: string;
  matterId?: string;
}>;

export type IndexResult = Readonly<{ chunksIndexed: number }>;

export async function indexDocumentVersion(
  db: PrismaClient,
  tenant: TenantContext,
  input: IndexDocumentVersionInput,
  source: DocumentTextSource,
): Promise<Result<IndexResult, AiError>> {
  // Verify the version belongs to the caller's firm before indexing anything.
  const version = await db.documentVersion.findFirst({
    where: { id: input.documentVersionId, firmId: tenant.firmId, documentId: input.documentId },
    select: { id: true, status: true },
  });
  if (!version) {
    return failure(aiError("NOT_FOUND", "Document version is not available for indexing."));
  }
  if (version.status !== "ACTIVE") {
    return failure(aiError("INVALID_INPUT", "Only an active document version can be indexed."));
  }

  const text = await source.getText(input.documentVersionId);
  if (text == null || text.trim().length === 0) {
    return failure(aiError("DEPENDENCY_UNAVAILABLE", "No extracted text is available for this document.", true));
  }

  const chunks = chunkText(text);

  await db.$transaction(async (tx) => {
    await tx.aiDocumentChunk.deleteMany({ where: { documentVersionId: input.documentVersionId, firmId: tenant.firmId } });
    if (chunks.length > 0) {
      await tx.aiDocumentChunk.createMany({
        data: chunks.map((c) => ({
          firmId: tenant.firmId,
          matterId: input.matterId ?? null,
          documentId: input.documentId,
          documentVersionId: input.documentVersionId,
          ordinal: c.ordinal,
          locator: c.locator,
          text: c.text,
          tokenEstimate: c.tokenEstimate,
        })),
      });
    }
  });

  return success({ chunksIndexed: chunks.length });
}

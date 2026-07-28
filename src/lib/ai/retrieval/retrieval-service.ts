import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import type { AiContextChunk } from "../contracts";

/**
 * Source-grounded retrieval. Returns permission-filtered, matter-scoped context
 * chunks for a query. Scoping is defence-in-depth: the query filters by firm AND
 * matter, and every returned chunk is re-checked to belong to the caller's firm.
 *
 * Retrieval is lexical (term-overlap) in this milestone — no external embedding
 * provider dependency. Vector/semantic retrieval is a later enhancement; the
 * interface (query -> ranked AiContextChunk[]) does not change.
 */
export type ScoredChunk = Readonly<{ chunk: RetrievableChunk; score: number }>;

export type RetrievableChunk = Readonly<{
  id: string;
  firmId: string;
  matterId: string | null;
  documentId: string;
  documentVersionId: string;
  locator: string;
  text: string;
}>;

const STOPWORDS = new Set([
  "the", "a", "an", "of", "to", "and", "or", "in", "on", "for", "with", "is", "are",
  "be", "by", "as", "at", "it", "this", "that", "from", "was", "were", "will",
]);

export function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Pure lexical scorer: term-frequency overlap, length-normalised. */
export function scoreChunks(query: string, chunks: readonly RetrievableChunk[]): ScoredChunk[] {
  const terms = tokenise(query);
  if (terms.length === 0) return chunks.map((chunk) => ({ chunk, score: 0 }));
  const termSet = new Set(terms);

  return chunks
    .map((chunk) => {
      const tokens = tokenise(chunk.text);
      if (tokens.length === 0) return { chunk, score: 0 };
      let hits = 0;
      const seen = new Set<string>();
      for (const tok of tokens) {
        if (termSet.has(tok)) {
          hits++;
          seen.add(tok);
        }
      }
      // Reward both frequency and coverage of distinct query terms.
      const coverage = seen.size / termSet.size;
      const density = hits / Math.sqrt(tokens.length);
      return { chunk, score: coverage * 2 + density };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
}

export type RetrieveInput = Readonly<{ matterId: string; query: string; topK?: number }>;

const FETCH_CAP = 500;
const DEFAULT_TOP_K = 8;

export async function retrieveContext(
  db: PrismaClient,
  tenant: TenantContext,
  input: RetrieveInput,
): Promise<readonly AiContextChunk[]> {
  const rows = await db.aiDocumentChunk.findMany({
    where: { firmId: tenant.firmId, matterId: input.matterId },
    select: {
      id: true,
      firmId: true,
      matterId: true,
      documentId: true,
      documentVersionId: true,
      locator: true,
      text: true,
    },
    take: FETCH_CAP,
    orderBy: { indexedAt: "desc" },
  });

  // Defence in depth: never let a non-firm chunk through even if a query is wrong.
  const safeRows = rows.filter((r) => r.firmId === tenant.firmId);
  const ranked = scoreChunks(input.query, safeRows).slice(0, input.topK ?? DEFAULT_TOP_K);
  if (ranked.length === 0) return [];

  // Resolve document titles for the matched documents (firm-scoped).
  const documentIds = [...new Set(ranked.map((r) => r.chunk.documentId))];
  const docs = await db.document.findMany({
    where: { id: { in: documentIds }, matter: { firmId: tenant.firmId } },
    select: { id: true, fileName: true },
  });
  const titleById = new Map(docs.map((d) => [d.id, d.fileName]));

  return ranked.map((r) => ({
    id: r.chunk.id,
    firmId: tenant.firmId,
    matterId: input.matterId,
    documentId: r.chunk.documentId,
    documentVersionId: r.chunk.documentVersionId,
    title: titleById.get(r.chunk.documentId) ?? "Document",
    locator: r.chunk.locator,
    text: r.chunk.text,
  }));
}

/**
 * Distinct indexed document versions for a matter, firm-scoped, with their file
 * name and chunk count. Lets the Document Intelligence UI offer only versions that
 * can actually be analysed.
 */
export async function listIndexedDocuments(
  db: PrismaClient,
  tenant: TenantContext,
  matterId: string,
): Promise<ReadonlyArray<{ documentId: string; documentVersionId: string; fileName: string; chunks: number }>> {
  const grouped = await db.aiDocumentChunk.groupBy({
    by: ["documentId", "documentVersionId"],
    where: { firmId: tenant.firmId, matterId },
    _count: { _all: true },
  });
  if (grouped.length === 0) return [];
  const docs = await db.document.findMany({
    where: { id: { in: [...new Set(grouped.map((g) => g.documentId))] }, matter: { firmId: tenant.firmId } },
    select: { id: true, fileName: true },
  });
  const titleById = new Map(docs.map((d) => [d.id, d.fileName]));
  return grouped.map((g) => ({
    documentId: g.documentId,
    documentVersionId: g.documentVersionId,
    fileName: titleById.get(g.documentId) ?? "Document",
    chunks: g._count._all,
  }));
}

/**
 * All indexed chunks for a single document version, firm-scoped. Used by document
 * analysis (which targets one version, not the whole matter). Empty if not indexed.
 */
export async function listVersionChunks(
  db: PrismaClient,
  tenant: TenantContext,
  matterId: string,
  documentVersionId: string,
  limit = 40,
): Promise<readonly AiContextChunk[]> {
  const rows = await db.aiDocumentChunk.findMany({
    where: { firmId: tenant.firmId, documentVersionId },
    orderBy: { ordinal: "asc" },
    take: limit,
    select: { id: true, documentId: true, documentVersionId: true, locator: true, text: true, firmId: true },
  });
  const safe = rows.filter((r) => r.firmId === tenant.firmId);
  if (safe.length === 0) return [];
  const docs = await db.document.findMany({
    where: { id: { in: [...new Set(safe.map((r) => r.documentId))] }, matter: { firmId: tenant.firmId } },
    select: { id: true, fileName: true },
  });
  const titleById = new Map(docs.map((d) => [d.id, d.fileName]));
  return safe.map((r) => ({
    id: r.id,
    firmId: tenant.firmId,
    matterId,
    documentId: r.documentId,
    documentVersionId: r.documentVersionId,
    title: titleById.get(r.documentId) ?? "Document",
    locator: r.locator,
    text: r.text,
  }));
}

/**
 * Recent indexed chunks for a matter, firm-scoped, without a query. Used by the
 * matter-summary path (which has no query) to prefer indexed content over
 * metadata. Returns an empty list when nothing is indexed.
 */
export async function listRecentChunks(
  db: PrismaClient,
  tenant: TenantContext,
  matterId: string,
  limit = 12,
): Promise<readonly AiContextChunk[]> {
  const rows = await db.aiDocumentChunk.findMany({
    where: { firmId: tenant.firmId, matterId },
    orderBy: { indexedAt: "desc" },
    take: limit,
    select: { id: true, documentId: true, documentVersionId: true, locator: true, text: true, firmId: true },
  });
  const safe = rows.filter((r) => r.firmId === tenant.firmId);
  if (safe.length === 0) return [];
  const docs = await db.document.findMany({
    where: { id: { in: [...new Set(safe.map((r) => r.documentId))] }, matter: { firmId: tenant.firmId } },
    select: { id: true, fileName: true },
  });
  const titleById = new Map(docs.map((d) => [d.id, d.fileName]));
  return safe.map((r) => ({
    id: r.id,
    firmId: tenant.firmId,
    matterId,
    documentId: r.documentId,
    documentVersionId: r.documentVersionId,
    title: titleById.get(r.documentId) ?? "Document",
    locator: r.locator,
    text: r.text,
  }));
}

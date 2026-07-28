import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import type { AiContextChunk } from "./contracts";

/**
 * Builds a permission-filtered, firm-scoped AI context for a matter.
 *
 * Milestone 3A is metadata-only (NO retrieval/RAG, no document body text): a
 * chunk is built from each document's title/category so the governed pipeline and
 * citation validation can be exercised end-to-end. A matter outside the caller's
 * firm yields an empty context (safe no-op), never another firm's data.
 */
export async function buildMatterContext(
  db: PrismaClient,
  tenant: TenantContext,
  matterId: string,
): Promise<readonly AiContextChunk[]> {
  const matter = await db.matter.findFirst({
    where: { id: matterId, firmId: tenant.firmId },
    select: {
      id: true,
      title: true,
      reference: true,
      court: true,
      documents: {
        select: { id: true, fileName: true, category: true },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });
  if (!matter) return [];

  const chunks: AiContextChunk[] = [];

  // A matter-overview chunk (metadata only).
  chunks.push({
    id: `matter:${matter.id}`,
    firmId: tenant.firmId,
    matterId: matter.id,
    documentId: matter.id,
    documentVersionId: matter.id,
    title: `Matter overview: ${matter.reference}`,
    locator: "overview",
    text: `Matter ${matter.reference} — ${matter.title}${matter.court ? ` (${matter.court})` : ""}.`,
  });

  // One metadata chunk per document — no document body text is loaded.
  for (const doc of matter.documents) {
    chunks.push({
      id: `doc:${doc.id}`,
      firmId: tenant.firmId,
      matterId: matter.id,
      documentId: doc.id,
      documentVersionId: doc.id,
      title: doc.fileName,
      locator: "metadata",
      text: `${String(doc.category).replace(/_/g, " ")}: ${doc.fileName}`,
    });
  }

  return chunks;
}

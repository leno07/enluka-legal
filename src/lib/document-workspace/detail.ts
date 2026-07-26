import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { documentCapabilities, isSafeInlinePreview, formatBytes } from "./security";
import type { DocumentDetailViewModel } from "./types";

export interface DocumentDetailDeps {
  db: PrismaClient;
  ctx: TenantContext;
}

/**
 * Document detail view model (Milestone 2C2A). Firm-scoped via `matter.firmId`;
 * a cross-firm/missing id returns `null` → safe 404. No storage key/bucket/hash.
 */
export async function buildDocumentDetail(
  deps: DocumentDetailDeps,
  documentId: string,
): Promise<DocumentDetailViewModel | null> {
  const { db, ctx } = deps;
  const doc = await db.document.findFirst({
    where: { id: documentId, matter: { firmId: ctx.firmId } },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      category: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      uploader: { select: { firstName: true, lastName: true } },
      matter: {
        select: {
          id: true,
          reference: true,
          title: true,
          clientName: true,
          client: { select: { displayName: true } },
        },
      },
      bundleDocuments: {
        select: { bundle: { select: { id: true, title: true, status: true } } },
      },
    },
  });
  if (!doc) return null;

  const caps = documentCapabilities(ctx.role);
  return {
    id: doc.id,
    name: doc.fileName,
    originalFileName: doc.fileName,
    documentType: doc.category,
    mimeType: doc.mimeType,
    sizeBytes: doc.fileSize,
    sizeLabel: formatBytes(doc.fileSize),
    status: "Uploaded",
    description: doc.description ?? undefined,
    matter: {
      id: doc.matter.id,
      reference: doc.matter.reference,
      title: doc.matter.title,
      clientDisplayName: doc.matter.client?.displayName ?? doc.matter.clientName,
    },
    uploadedAt: doc.createdAt.toISOString(),
    uploadedBy: doc.uploader ? `${doc.uploader.firstName} ${doc.uploader.lastName}`.trim() : undefined,
    lastUpdatedAt: doc.updatedAt.toISOString(),
    bundleMembership: doc.bundleDocuments.map((bd) => ({
      bundleId: bd.bundle.id,
      bundleTitle: bd.bundle.title,
      status: bd.bundle.status,
    })),
    canPreview: caps.canDownload && isSafeInlinePreview(doc.mimeType),
    canDownload: caps.canDownload,
    canEditMetadata: caps.canEditMetadata,
    canDelete: caps.canDelete,
  };
}

/**
 * Server-ONLY resolver for the download route (a trusted server process). Returns
 * the storage key/bucket + name/mime for a firm-owned document, or `null` for a
 * cross-firm/missing id. This is never returned to the browser.
 */
export async function resolveDocumentForDownload(
  deps: DocumentDetailDeps,
  documentId: string,
): Promise<{ storageKey: string; bucket: string; fileName: string; mimeType: string } | null> {
  const doc = await deps.db.document.findFirst({
    where: { id: documentId, matter: { firmId: deps.ctx.firmId } },
    select: { storageKey: true, bucket: true, fileName: true, mimeType: true },
  });
  return doc ?? null;
}

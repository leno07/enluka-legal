import type { Prisma, PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { documentCapabilities, isSafeInlinePreview, formatBytes } from "./security";
import type {
  DocumentWorkspaceFilters,
  DocumentWorkspaceViewModel,
  DocumentWorkspaceItem,
  WorkspaceBundleSummary,
} from "./types";

/**
 * Document Workspace server-side view model (Milestone 2C2A). Always firm-scoped
 * through `matter.firmId`; returns explicit DTOs with NO storage keys, buckets or
 * hashes; bounded + paginated; capabilities derived from the caller's role; no
 * document content is read into the list.
 */
export interface DocumentWorkspaceDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const BUNDLE_LIMIT = 10;

function clientName(matter: {
  clientName: string;
  client: { displayName: string } | null;
}): string {
  return matter.client?.displayName ?? matter.clientName;
}

export async function buildDocumentWorkspace(
  deps: DocumentWorkspaceDeps,
  filters: DocumentWorkspaceFilters,
): Promise<DocumentWorkspaceViewModel> {
  const now = deps.now?.() ?? new Date();
  const { db, ctx } = deps;
  const firmId = ctx.firmId;
  const caps = documentCapabilities(ctx.role);

  const where: Prisma.DocumentWhereInput = { matter: { firmId } };
  if (filters.matterId) where.matterId = filters.matterId;
  if (filters.documentType) {
    where.category = filters.documentType as Prisma.DocumentWhereInput["category"];
  }
  if (filters.query) {
    where.OR = [
      { fileName: { contains: filters.query, mode: "insensitive" } },
      { description: { contains: filters.query, mode: "insensitive" } },
    ];
  }

  let degraded = false;
  let documents: DocumentWorkspaceItem[] = [];
  let total = 0;

  try {
    const [rows, count] = await Promise.all([
      db.document.findMany({
        where,
        // Explicit select — never storageKey/bucket/hash.
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          category: true,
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
        },
        orderBy: { createdAt: "desc" },
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      db.document.count({ where }),
    ]);
    total = count;
    documents = rows.map((d) => ({
      id: d.id,
      name: d.fileName,
      originalFileName: d.fileName,
      documentType: d.category,
      mimeType: d.mimeType,
      sizeBytes: d.fileSize,
      sizeLabel: formatBytes(d.fileSize),
      status: "Uploaded", // explicit; no scan/approval status is inferred
      matter: {
        id: d.matter.id,
        reference: d.matter.reference,
        title: d.matter.title,
        clientDisplayName: clientName(d.matter),
      },
      uploadedAt: d.createdAt.toISOString(),
      uploadedBy: d.uploader ? `${d.uploader.firstName} ${d.uploader.lastName}`.trim() : undefined,
      lastUpdatedAt: d.updatedAt.toISOString(),
      canPreview: caps.canDownload && isSafeInlinePreview(d.mimeType),
      canDownload: caps.canDownload,
      canEditMetadata: caps.canEditMetadata,
      canDelete: caps.canDelete,
    }));
  } catch {
    degraded = true;
  }

  const [recent, bundleFailures, bundleRows] = await Promise.all([
    db.document
      .count({ where: { ...where, createdAt: { gte: new Date(now.getTime() - RECENT_WINDOW_MS) } } })
      .catch(() => 0),
    db.bundle.count({ where: { status: "FAILED", matter: { firmId } } }).catch(() => 0),
    db.bundle
      .findMany({
        where: { matter: { firmId, ...(filters.matterId ? { id: filters.matterId } : {}) } },
        select: {
          id: true,
          title: true,
          status: true,
          errorMessage: true,
          updatedAt: true,
          matterId: true,
          matter: { select: { reference: true } },
          _count: { select: { documents: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: BUNDLE_LIMIT,
      })
      .catch(() => []),
  ]);

  const bundles: WorkspaceBundleSummary[] = bundleRows.map((b) => ({
    id: b.id,
    name: b.title,
    status: b.status,
    matterId: b.matterId,
    matterReference: b.matter.reference,
    documentCount: b._count.documents,
    updatedAt: b.updatedAt.toISOString(),
    failureMessage: b.status === "FAILED" ? (b.errorMessage ?? "Generation failed") : undefined,
  }));

  return {
    summary: { total, recent, bundleFailures },
    documents,
    bundles,
    filters: {
      query: filters.query,
      matterId: filters.matterId,
      documentType: filters.documentType,
    },
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    },
    degraded,
  };
}

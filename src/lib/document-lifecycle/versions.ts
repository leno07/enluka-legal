import type { PrismaClient, Prisma } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { documentCapabilities, formatBytes } from "../document-workspace/security";
import { generateVersionStorageKey } from "./keys";
import {
  initialScanStatus,
  orchestrateScan,
  toScanStatus,
  type MalwareScanner,
} from "./malware-scan";
import type { DocumentVersionHistoryVM, DocumentVersionVM } from "./types";

/**
 * Tenant-safe document version operations (Milestone 2C2B, Part F).
 *
 * A logical `Document` stays stable; each version is a NEW row with a NEW,
 * server-generated storage key — existing objects are never moved or overwritten.
 * Version numbers are assigned transactionally and are unique per document (DB
 * constraint), so racing uploads cannot share a number. Every read/write is
 * firm-scoped through `matter.firmId`; a cross-firm id returns null (safe 404).
 * No storage key/bucket/checksum is exposed in any client DTO.
 *
 * Lifecycle: a freshly-initiated upload sits QUARANTINED (uploaded bytes are not
 * yet the active version — consistent with the "no malware scan" posture) until
 * `completeVersionUpload` promotes it to ACTIVE and supersedes the previous one.
 */
export interface VersionDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => number;
}

const TEXT_COMPARISON_MIME = new Set(["text/plain", "text/markdown"]);

function textComparable(mime: string): boolean {
  return TEXT_COMPARISON_MIME.has(mime.toLowerCase().trim());
}

/** Firm-scoped ownership check for the logical document. */
async function findOwnedDocument(deps: VersionDeps, documentId: string) {
  return deps.db.document.findFirst({
    where: { id: documentId, matter: { firmId: deps.ctx.firmId } },
    select: { id: true, matterId: true },
  });
}

/** Version history view model. Cross-firm/missing document → null (safe 404). */
export async function listVersions(
  deps: VersionDeps,
  documentId: string,
): Promise<DocumentVersionHistoryVM | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  const caps = documentCapabilities(deps.ctx.role);
  const rows = await deps.db.documentVersion.findMany({
    where: { documentId, firmId: deps.ctx.firmId, status: { not: "DELETED" } },
    select: {
      id: true,
      versionNumber: true,
      originalFileName: true,
      mimeType: true,
      sizeBytes: true,
      status: true,
      note: true,
      createdAt: true,
      uploadedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { versionNumber: "desc" },
  });

  const versions: DocumentVersionVM[] = rows.map((v) => ({
    id: v.id,
    versionNumber: v.versionNumber,
    originalFileName: v.originalFileName,
    mimeType: v.mimeType,
    sizeBytes: v.sizeBytes ?? undefined,
    sizeLabel: formatBytes(v.sizeBytes ?? undefined),
    status: v.status,
    isCurrent: v.status === "ACTIVE",
    uploadedAt: v.createdAt.toISOString(),
    uploadedBy: v.uploadedBy
      ? `${v.uploadedBy.firstName} ${v.uploadedBy.lastName}`.trim()
      : undefined,
    note: v.note ?? undefined,
    canDownload: caps.canDownload,
    canRestore: caps.canEditMetadata && v.status !== "ACTIVE",
    textComparisonSupported: textComparable(v.mimeType),
  }));

  const current = versions.find((v) => v.isCurrent);
  return {
    documentId,
    currentVersionNumber: current?.versionNumber,
    versions,
    canUploadVersion: caps.canUpload,
    canRestore: caps.canEditMetadata,
  };
}

export interface CreateVersionInput {
  fileName: string;
  mimeType: string;
  fileSize: number;
  note?: string;
}

export interface VersionUploadIntent {
  versionId: string;
  versionNumber: number;
  /** SERVER-ONLY — the route presigns this and never returns it to the browser. */
  storageKey: string;
  bucket: string;
  mimeType: string;
}

/**
 * Initiate a new version upload. Assigns the next version number transactionally
 * (retrying on the unique(documentId, versionNumber) race) and generates a
 * server-side storage key. A client-submitted version number is impossible — the
 * input has no such field. Returns null for a cross-firm/missing document.
 */
export async function createVersionUploadIntent(
  deps: VersionDeps,
  documentId: string,
  input: CreateVersionInput,
  bucket: string,
): Promise<VersionUploadIntent | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  const now = deps.now ?? (() => Date.now());
  const MAX_ATTEMPTS = 5;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const agg = await deps.db.documentVersion.aggregate({
      where: { documentId },
      _max: { versionNumber: true },
    });
    const versionNumber = (agg._max.versionNumber ?? 0) + 1;
    const storageKey = generateVersionStorageKey(
      deps.ctx.firmId,
      doc.matterId,
      documentId,
      versionNumber,
      input.fileName,
      now,
    );
    try {
      const created = await deps.db.documentVersion.create({
        data: {
          firmId: deps.ctx.firmId,
          documentId,
          versionNumber,
          storageKey,
          bucket,
          originalFileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.fileSize,
          status: "QUARANTINED", // promoted to ACTIVE on completeVersionUpload
          // When scanning is enabled, the object starts PENDING (blocked until a
          // CLEAN result); otherwise SKIPPED (unchanged legacy behaviour).
          scanStatus: initialScanStatus(),
          note: input.note ?? null,
          uploadedById: deps.ctx.userId,
        },
        select: { id: true, versionNumber: true, storageKey: true, bucket: true, mimeType: true },
      });
      return {
        versionId: created.id,
        versionNumber: created.versionNumber,
        storageKey: created.storageKey,
        bucket: created.bucket,
        mimeType: created.mimeType,
      };
    } catch (err) {
      // Unique-violation on (documentId, versionNumber): another upload won the
      // race for this number — recompute and retry with the next number.
      if ((err as { code?: string }).code === "P2002") continue;
      throw err;
    }
  }
  return null;
}

/**
 * Promote a QUARANTINED version to ACTIVE, supersede the previous ACTIVE version,
 * and point the parent Document at the new current object (so the 2C2A workspace
 * and download reflect the current version). Firm-scoped; returns false if the
 * version is not owned or not in the QUARANTINED state.
 */
export async function completeVersionUpload(
  deps: VersionDeps,
  documentId: string,
  versionId: string,
): Promise<boolean> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return false;

  return deps.db.$transaction(async (tx: Prisma.TransactionClient) => {
    const version = await tx.documentVersion.findFirst({
      where: { id: versionId, documentId, firmId: deps.ctx.firmId },
      select: {
        id: true, status: true, storageKey: true, bucket: true,
        originalFileName: true, mimeType: true, sizeBytes: true, checksum: true,
      },
    });
    if (!version || version.status !== "QUARANTINED") return false;

    await tx.documentVersion.updateMany({
      where: { documentId, status: "ACTIVE" },
      data: { status: "SUPERSEDED" },
    });
    await tx.documentVersion.update({
      where: { id: versionId },
      data: { status: "ACTIVE" },
    });
    // Keep the logical Document pointing at the current object.
    await tx.document.update({
      where: { id: documentId },
      data: {
        storageKey: version.storageKey,
        bucket: version.bucket,
        fileName: version.originalFileName,
        mimeType: version.mimeType,
        fileSize: version.sizeBytes ?? undefined,
        hash: version.checksum ?? undefined,
      },
    });
    return true;
  });
}

/**
 * Restore a prior version by creating a NEW current version that references the
 * same stored object — history is NEVER erased. Returns the new version number,
 * or null if the target is not owned / not restorable.
 */
export async function restoreVersion(
  deps: VersionDeps,
  documentId: string,
  targetVersionNumber: number,
): Promise<{ newVersionNumber: number } | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  return deps.db.$transaction(async (tx: Prisma.TransactionClient) => {
    const target = await tx.documentVersion.findFirst({
      where: {
        documentId,
        firmId: deps.ctx.firmId,
        versionNumber: targetVersionNumber,
        status: { not: "DELETED" },
      },
      select: {
        storageKey: true, bucket: true, originalFileName: true,
        mimeType: true, sizeBytes: true, checksum: true, versionNumber: true,
      },
    });
    if (!target) return null;

    const agg = await tx.documentVersion.aggregate({
      where: { documentId },
      _max: { versionNumber: true },
    });
    const newVersionNumber = (agg._max.versionNumber ?? 0) + 1;

    await tx.documentVersion.updateMany({
      where: { documentId, status: "ACTIVE" },
      data: { status: "SUPERSEDED" },
    });
    await tx.documentVersion.create({
      data: {
        firmId: deps.ctx.firmId,
        documentId,
        versionNumber: newVersionNumber,
        storageKey: target.storageKey,
        bucket: target.bucket,
        originalFileName: target.originalFileName,
        mimeType: target.mimeType,
        sizeBytes: target.sizeBytes,
        checksum: target.checksum,
        status: "ACTIVE",
        note: `Restored from v${target.versionNumber}`,
        uploadedById: deps.ctx.userId,
      },
    });
    await tx.document.update({
      where: { id: documentId },
      data: {
        storageKey: target.storageKey,
        bucket: target.bucket,
        fileName: target.originalFileName,
        mimeType: target.mimeType,
        fileSize: target.sizeBytes ?? undefined,
        hash: target.checksum ?? undefined,
      },
    });
    return { newVersionNumber };
  });
}

/**
 * Server-ONLY resolver for a version download. Returns the storage key/bucket for
 * a firm-owned version, or null cross-firm. Never returned to the browser.
 */
export async function resolveVersionForDownload(
  deps: VersionDeps,
  documentId: string,
  versionId: string,
): Promise<{
  storageKey: string;
  bucket: string;
  fileName: string;
  mimeType: string;
  scanStatus: import("@prisma/client").DocumentScanStatus;
} | null> {
  const version = await deps.db.documentVersion.findFirst({
    where: {
      id: versionId,
      documentId,
      firmId: deps.ctx.firmId,
      document: { matter: { firmId: deps.ctx.firmId } },
      status: { not: "DELETED" },
    },
    select: { storageKey: true, bucket: true, originalFileName: true, mimeType: true, scanStatus: true },
  });
  if (!version) return null;
  return {
    storageKey: version.storageKey,
    bucket: version.bucket,
    fileName: version.originalFileName,
    mimeType: version.mimeType,
    scanStatus: version.scanStatus,
  };
}

/**
 * Scan a version's object and persist the outcome. Firm-scoped. Runs the injected
 * scanner (fail-closed), then records `scanStatus`/`scanReference`/`scannedAt`.
 * Returns the persisted status, or null for a cross-firm/missing version.
 */
export async function scanVersion(
  deps: VersionDeps,
  documentId: string,
  versionId: string,
  scanner: MalwareScanner,
  getBytes: (bucket: string, key: string) => Promise<Buffer>,
): Promise<import("@prisma/client").DocumentScanStatus | null> {
  const version = await deps.db.documentVersion.findFirst({
    where: { id: versionId, documentId, firmId: deps.ctx.firmId },
    select: { storageKey: true, bucket: true, sizeBytes: true },
  });
  if (!version) return null;

  const result = await orchestrateScan(scanner, {
    bucket: version.bucket,
    storageKey: version.storageKey,
    sizeBytes: version.sizeBytes ?? undefined,
    getBytes: () => getBytes(version.bucket, version.storageKey),
  });
  const status = toScanStatus(result);

  await deps.db.documentVersion.update({
    where: { id: versionId },
    data: {
      scanStatus: status,
      scanReference: result.providerReference ?? null,
      scannedAt: new Date(result.scannedAt),
    },
  });
  return status;
}

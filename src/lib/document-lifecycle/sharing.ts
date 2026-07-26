import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { formatBytes } from "../document-workspace/security";
import { canCreateShare, canRevokeShare } from "./capabilities";
import {
  generateShareToken,
  hashShareToken,
  hashRecipientEmail,
} from "./keys";
import type { DocumentSharesVM, DocumentShareVM, PublicSharedDocumentVM } from "./types";

/**
 * Secure, time-limited document sharing (Milestone 2C2B, Part K).
 *
 * A share is a bearer link whose token carries >=256 bits of entropy. Only the
 * SHA-256 HASH is stored; the raw token is returned ONCE at creation and never
 * persisted or logged. Links are always expiring and optionally download-limited;
 * there are NO permanent public links. Public resolution hashes the presented
 * token, compares against stored hashes, and reveals nothing about whether an
 * invalid token ever existed. Legal hold blocks external distribution.
 */
export interface ShareDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

/** Bounded expiry — conservative default, hard maximum (env-configurable). */
export const DEFAULT_SHARE_EXPIRY_DAYS = 7;
export function maxShareExpiryDays(): number {
  const raw = Number(process.env.DOCUMENT_SHARE_MAX_EXPIRY_DAYS);
  return Number.isFinite(raw) && raw > 0 && raw <= 90 ? Math.floor(raw) : 30;
}

async function findOwnedDocument(deps: ShareDeps, documentId: string) {
  return deps.db.document.findFirst({
    where: { id: documentId, matter: { firmId: deps.ctx.firmId } },
    select: { id: true, fileName: true },
  });
}

export interface CreateShareInput {
  expiresInDays: number;
  maximumDownloads?: number;
  recipientEmail?: string;
  note?: string;
}

export interface CreatedShare {
  shareId: string;
  /** RAW token — returned ONCE to the creator, never stored or logged. */
  token: string;
  expiresAt: Date;
}

/**
 * Create a secure share. Firm + document ownership enforced. Expiry is clamped to
 * the configured maximum. Returns null for a cross-firm/missing document.
 */
export async function createShare(
  deps: ShareDeps,
  documentId: string,
  input: CreateShareInput,
  tokenFactory: typeof generateShareToken = generateShareToken,
): Promise<CreatedShare | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  const now = deps.now?.() ?? new Date();
  const days = Math.min(Math.max(1, Math.floor(input.expiresInDays)), maxShareExpiryDays());
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const { token, tokenHash } = tokenFactory();

  const created = await deps.db.documentShare.create({
    data: {
      firmId: deps.ctx.firmId,
      documentId,
      tokenHash,
      status: "ACTIVE",
      expiresAt,
      maximumDownloads:
        input.maximumDownloads && input.maximumDownloads > 0
          ? Math.floor(input.maximumDownloads)
          : null,
      recipientEmailHash: input.recipientEmail
        ? hashRecipientEmail(input.recipientEmail)
        : null,
      note: input.note ?? null,
      createdById: deps.ctx.userId,
    },
    select: { id: true, expiresAt: true },
  });

  return { shareId: created.id, token, expiresAt: created.expiresAt };
}

/** Share list view model. Cross-firm/missing document → null (safe 404). */
export async function listShares(
  deps: ShareDeps,
  documentId: string,
): Promise<DocumentSharesVM | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  const now = deps.now?.() ?? new Date();
  const rows = await deps.db.documentShare.findMany({
    where: { documentId, firmId: deps.ctx.firmId },
    select: {
      id: true,
      status: true,
      expiresAt: true,
      maximumDownloads: true,
      downloadCount: true,
      createdAt: true,
      revokedAt: true,
      createdBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const canRevoke = canRevokeShare(deps.ctx.role);
  const shares: DocumentShareVM[] = rows.map((s) => {
    const limitReached = s.maximumDownloads != null && s.downloadCount >= s.maximumDownloads;
    const active = s.status === "ACTIVE" && s.expiresAt > now && !limitReached;
    return {
      id: s.id,
      status: active ? "ACTIVE" : s.status === "REVOKED" ? "REVOKED" : "EXPIRED",
      expiresAt: s.expiresAt.toISOString(),
      maximumDownloads: s.maximumDownloads ?? undefined,
      downloadCount: s.downloadCount,
      createdAt: s.createdAt.toISOString(),
      createdBy: s.createdBy
        ? `${s.createdBy.firstName} ${s.createdBy.lastName}`.trim()
        : undefined,
      revokedAt: s.revokedAt?.toISOString(),
      active,
      canRevoke: canRevoke && active,
    };
  });

  return {
    documentId,
    shares,
    canCreateShare: canCreateShare(deps.ctx.role),
    maxExpiryDays: maxShareExpiryDays(),
    defaultExpiryDays: DEFAULT_SHARE_EXPIRY_DAYS,
  };
}

/** Revoke a single share immediately. Firm-scoped. Returns false if not owned. */
export async function revokeShare(
  deps: ShareDeps,
  documentId: string,
  shareId: string,
): Promise<boolean> {
  const now = deps.now?.() ?? new Date();
  const { count } = await deps.db.documentShare.updateMany({
    where: { id: shareId, documentId, firmId: deps.ctx.firmId, status: "ACTIVE" },
    data: { status: "REVOKED", revokedAt: now, revokedById: deps.ctx.userId },
  });
  return count === 1;
}

/**
 * Revoke ALL active shares for a document (used before destructive deletion so no
 * live link survives). Firm-scoped. Returns the number revoked.
 */
export async function revokeAllSharesForDocument(
  deps: ShareDeps,
  documentId: string,
): Promise<number> {
  const now = deps.now?.() ?? new Date();
  const { count } = await deps.db.documentShare.updateMany({
    where: { documentId, firmId: deps.ctx.firmId, status: "ACTIVE" },
    data: { status: "REVOKED", revokedAt: now, revokedById: deps.ctx.userId },
  });
  return count;
}

export type PublicShareResolution =
  | {
      ok: true;
      shareId: string;
      firmId: string;
      storageKey: string;
      bucket: string;
      fileName: string;
      mimeType: string;
      public: PublicSharedDocumentVM;
    }
  | { ok: false };

/**
 * Resolve a presented bearer token for public download. NO tenant context — this
 * is the public path. Reveals nothing about invalid tokens (always a generic
 * failure). Enforces status/expiry/limit, verifies the document exists and is not
 * under legal hold, increments the count transactionally, and expires the link
 * when the limit is reached. Returns the storage key ONLY on success (server-side;
 * the route presigns a short-lived URL and never returns the key to the browser).
 */
export async function resolvePublicShare(
  db: PrismaClient,
  token: string,
  now: Date = new Date(),
): Promise<PublicShareResolution> {
  if (!token || token.length < 16) return { ok: false };
  const tokenHash = hashShareToken(token);

  const share = await db.documentShare.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      firmId: true,
      status: true,
      expiresAt: true,
      maximumDownloads: true,
      downloadCount: true,
      document: {
        select: {
          fileName: true,
          storageKey: true,
          bucket: true,
          mimeType: true,
          fileSize: true,
          retention: { select: { legalHold: true } },
        },
      },
    },
  });

  // Generic failure for every rejection reason — no existence disclosure.
  if (!share) return { ok: false };
  if (share.status !== "ACTIVE") return { ok: false };
  if (share.expiresAt <= now) return { ok: false };
  if (share.maximumDownloads != null && share.downloadCount >= share.maximumDownloads) {
    return { ok: false };
  }
  if (!share.document || !share.document.storageKey) return { ok: false };
  if (share.document.retention?.legalHold) return { ok: false };

  // Count the download transactionally; only proceed if we won the increment
  // (guards against a limit being exceeded by concurrent requests).
  const limit = share.maximumDownloads;
  const res = await db.documentShare.updateMany({
    where: {
      id: share.id,
      status: "ACTIVE",
      ...(limit != null ? { downloadCount: { lt: limit } } : {}),
    },
    data: { downloadCount: { increment: 1 } },
  });
  if (res.count !== 1) return { ok: false };

  const newCount = share.downloadCount + 1;
  if (limit != null && newCount >= limit) {
    await db.documentShare.updateMany({
      where: { id: share.id },
      data: { status: "EXPIRED" },
    });
  }

  return {
    ok: true,
    shareId: share.id,
    firmId: share.firmId,
    storageKey: share.document.storageKey,
    bucket: share.document.bucket,
    fileName: share.document.fileName,
    mimeType: share.document.mimeType,
    public: {
      fileName: share.document.fileName,
      sizeLabel: formatBytes(share.document.fileSize),
      expiresAt: share.expiresAt.toISOString(),
      downloadsRemaining: limit != null ? Math.max(0, limit - newCount) : undefined,
    },
  };
}

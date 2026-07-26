import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { canManageRetention, canManageLegalHold } from "./capabilities";
import type { RetentionVM } from "./types";

/**
 * Retention + legal-hold metadata (Milestone 2C2B, Part I/J).
 *
 * This milestone stores retention METADATA and enforces legal hold; it performs
 * NO automated destruction and invents NO retention periods (a "DESTROY"
 * disposition is a REVIEW proposal only). Legal hold, once set, blocks logical and
 * physical destruction — enforced server-side and unconditionally while the hold
 * record says `legalHold = true`, regardless of any feature flag.
 */
export interface RetentionDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

/** Firm-scoped ownership check for the logical document. */
async function findOwnedDocument(deps: RetentionDeps, documentId: string) {
  return deps.db.document.findFirst({
    where: { id: documentId, matter: { firmId: deps.ctx.firmId } },
    select: { id: true },
  });
}

export class LegalHoldError extends Error {
  constructor(message = "Document is under legal hold and cannot be destroyed") {
    super(message);
    this.name = "LegalHoldError";
  }
}

/** Retention view model. Cross-firm/missing document → null (safe 404). */
export async function getRetention(
  deps: RetentionDeps,
  documentId: string,
): Promise<RetentionVM | null> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return null;

  const row = await deps.db.documentRetention.findFirst({
    where: { documentId, firmId: deps.ctx.firmId },
    select: {
      classification: true,
      reviewAt: true,
      disposition: true,
      reviewNote: true,
      legalHold: true,
      legalHoldReason: true,
      legalHoldSetAt: true,
      legalHoldSetBy: { select: { firstName: true, lastName: true } },
    },
  });

  const canEditRetention = canManageRetention(deps.ctx.role);
  const canHold = canManageLegalHold(deps.ctx.role);

  if (!row) {
    return {
      documentId,
      disposition: "REVIEW",
      legalHold: false,
      policyMissing: true,
      canEditRetention,
      canManageLegalHold: canHold,
      destructionAutomated: false,
    };
  }

  return {
    documentId,
    classification: row.classification,
    reviewAt: row.reviewAt?.toISOString(),
    disposition: row.disposition,
    reviewNote: row.reviewNote ?? undefined,
    legalHold: row.legalHold,
    legalHoldReason: row.legalHoldReason ?? undefined,
    legalHoldSetAt: row.legalHoldSetAt?.toISOString(),
    legalHoldSetBy: row.legalHoldSetBy
      ? `${row.legalHoldSetBy.firstName} ${row.legalHoldSetBy.lastName}`.trim()
      : undefined,
    policyMissing: !row.classification,
    canEditRetention,
    canManageLegalHold: canHold,
    destructionAutomated: false,
  };
}

export interface RetentionInput {
  classification: string;
  reviewAt?: Date | null;
  disposition: "REVIEW" | "RETAIN" | "DESTROY" | "TRANSFER";
  reviewNote?: string | null;
}

/**
 * Upsert retention metadata (classification/review date/disposition). Firm-scoped;
 * NEVER changes legal-hold state. Returns false for a cross-firm/missing document.
 */
export async function updateRetention(
  deps: RetentionDeps,
  documentId: string,
  input: RetentionInput,
): Promise<boolean> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return false;

  await deps.db.documentRetention.upsert({
    where: { documentId },
    create: {
      firmId: deps.ctx.firmId,
      documentId,
      classification: input.classification,
      reviewAt: input.reviewAt ?? null,
      disposition: input.disposition,
      reviewNote: input.reviewNote ?? null,
    },
    update: {
      classification: input.classification,
      reviewAt: input.reviewAt ?? null,
      disposition: input.disposition,
      reviewNote: input.reviewNote ?? null,
    },
  });
  return true;
}

/** Apply a legal hold (reason required). Firm-scoped. Returns false if not owned. */
export async function applyLegalHold(
  deps: RetentionDeps,
  documentId: string,
  reason: string,
): Promise<boolean> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return false;
  const now = deps.now?.() ?? new Date();

  await deps.db.documentRetention.upsert({
    where: { documentId },
    create: {
      firmId: deps.ctx.firmId,
      documentId,
      classification: "",
      disposition: "REVIEW",
      legalHold: true,
      legalHoldReason: reason,
      legalHoldSetAt: now,
      legalHoldSetById: deps.ctx.userId,
    },
    update: {
      legalHold: true,
      legalHoldReason: reason,
      legalHoldSetAt: now,
      legalHoldSetById: deps.ctx.userId,
    },
  });
  return true;
}

/** Release a legal hold (reason required, recorded in the review note). */
export async function releaseLegalHold(
  deps: RetentionDeps,
  documentId: string,
  reason: string,
): Promise<boolean> {
  const doc = await findOwnedDocument(deps, documentId);
  if (!doc) return false;

  const { count } = await deps.db.documentRetention.updateMany({
    where: { documentId, firmId: deps.ctx.firmId, legalHold: true },
    data: {
      legalHold: false,
      legalHoldReason: null,
      legalHoldSetAt: null,
      legalHoldSetById: null,
      reviewNote: `Legal hold released: ${reason}`,
    },
  });
  return count === 1;
}

/** True if the document currently has an active legal hold. */
export async function isDocumentOnHold(
  deps: RetentionDeps,
  documentId: string,
): Promise<boolean> {
  const row = await deps.db.documentRetention.findFirst({
    where: { documentId, firmId: deps.ctx.firmId, legalHold: true },
    select: { id: true },
  });
  return row != null;
}

/**
 * Server-side destruction gate. Throws LegalHoldError if the document is on hold.
 * Both logical deletion and any physical storage removal MUST pass through this.
 */
export async function assertDocumentDeletable(
  deps: RetentionDeps,
  documentId: string,
): Promise<void> {
  if (await isDocumentOnHold(deps, documentId)) {
    throw new LegalHoldError();
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { canManageLegalHold } from "@/lib/document-lifecycle/capabilities";
import { applyLegalHold, releaseLegalHold } from "@/lib/document-lifecycle/retention";
import { legalHoldApplySchema, legalHoldReleaseSchema } from "@/lib/validators/document-lifecycle";

/** POST /api/documents/[documentId]/legal-hold — apply a legal hold (reason required). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!canManageLegalHold(user.role)) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = legalHoldApplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);
    const ok = await applyLegalHold({ db: prisma, ctx }, documentId, parsed.data.reason);
    if (!ok) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentLegalHold",
      entityId: documentId,
      newValue: { event: "legal_hold_applied" },
      req,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to apply legal hold", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/** DELETE /api/documents/[documentId]/legal-hold — release a hold (reason + confirm). */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!canManageLegalHold(user.role)) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = legalHoldReleaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "A reason and explicit confirmation are required", code: "VALIDATION_ERROR" },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);
    const ok = await releaseLegalHold({ db: prisma, ctx }, documentId, parsed.data.reason);
    if (!ok) {
      return NextResponse.json({ error: "No active hold found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentLegalHold",
      entityId: documentId,
      newValue: { event: "legal_hold_released" },
      req,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to release legal hold", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

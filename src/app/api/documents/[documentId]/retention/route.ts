import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { canManageRetention } from "@/lib/document-lifecycle/capabilities";
import { getRetention, updateRetention } from "@/lib/document-lifecycle/retention";
import { retentionSchema } from "@/lib/validators/document-lifecycle";

/** GET /api/documents/[documentId]/retention — retention + hold state. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  const { documentId } = await params;
  try {
    const ctx = createTenantContext(user);
    const model = await getRetention({ db: prisma, ctx }, documentId);
    if (!model) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json({ error: "Unable to load retention", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/** PUT /api/documents/[documentId]/retention — set retention metadata (review only). */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!canManageRetention(user.role)) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = retentionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);
    const ok = await updateRetention({ db: prisma, ctx }, documentId, {
      classification: parsed.data.classification,
      reviewAt: parsed.data.reviewAt ? new Date(parsed.data.reviewAt) : null,
      disposition: parsed.data.disposition,
      reviewNote: parsed.data.reviewNote ?? null,
    });
    if (!ok) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentRetention",
      entityId: documentId,
      newValue: { disposition: parsed.data.disposition, fields: Object.keys(parsed.data) },
      req,
    });
    const model = await getRetention({ db: prisma, ctx }, documentId);
    return NextResponse.json(model);
  } catch {
    return NextResponse.json({ error: "Unable to update retention", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

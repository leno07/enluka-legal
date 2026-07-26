import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { buildDocumentDetail } from "@/lib/document-workspace/detail";
import { documentCapabilities } from "@/lib/document-workspace/security";
import { updateDocumentMetadataSchema } from "@/lib/validators/document-workspace";

/** GET /api/documents/[documentId] — document detail (safe 404 cross-firm). */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const { documentId } = await params;
  try {
    const ctx = createTenantContext(user);
    const model = await buildDocumentDetail({ db: prisma, ctx }, documentId);
    if (!model) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load document", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

/** PATCH /api/documents/[documentId] — edit supported metadata only. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!documentCapabilities(user.role).canEditMetadata) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = updateDocumentMetadataSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);
    const { count } = await repo.documents.updateById(documentId, {
      category: parsed.data.category,
      description: parsed.data.description,
    });
    if (count !== 1) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "Document",
      entityId: documentId,
      newValue: { fields: Object.keys(parsed.data) },
      req,
    });

    const updated = await buildDocumentDetail({ db: prisma, ctx }, documentId);
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Unable to update document", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

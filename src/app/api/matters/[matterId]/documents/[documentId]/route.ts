import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { generateDownloadUrl } from "@/lib/storage";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { isDocumentOnHold } from "@/lib/document-lifecycle/retention";
import { revokeAllSharesForDocument } from "@/lib/document-lifecycle/sharing";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string; documentId: string }> }
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const { matterId, documentId } = await params;

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      matterId,
      matter: { firmId: user.firmId },
    },
    include: {
      uploader: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json(document);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string; documentId: string }> }
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const { matterId, documentId } = await params;

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      matterId,
      matter: { firmId: user.firmId },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const ctx = createTenantContext(user);

  // Legal hold blocks destruction (logical AND physical). This gate is always on,
  // never bypassed by a feature flag. A held document cannot be deleted, and since
  // no storage-removal path runs without passing this gate, its object is safe too.
  if (await isDocumentOnHold({ db: prisma, ctx }, documentId)) {
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "Document",
      entityId: documentId,
      newValue: { event: "deletion_blocked_legal_hold" },
      req,
    });
    return NextResponse.json(
      { error: "Document is under legal hold and cannot be deleted", code: "LEGAL_HOLD" },
      { status: 409 },
    );
  }

  // Explicit confirmation is required for this destructive action.
  if (req.nextUrl.searchParams.get("confirm") !== "true") {
    return NextResponse.json(
      { error: "Deletion must be explicitly confirmed", code: "CONFIRMATION_REQUIRED" },
      { status: 400 },
    );
  }

  // Revoke any active shares BEFORE destroying the document, so no live link
  // survives (and the revocation is audited even though rows then cascade-delete).
  const revoked = await revokeAllSharesForDocument({ db: prisma, ctx }, documentId);

  // Firm-scoped delete: the mutation itself matches id + authenticated firmId
  // (via matter.firmId), so it no longer relies solely on the find-check above.
  const repo = new TenantRepository(ctx);
  const { count } = await repo.documents.deleteById(documentId);
  if (count === 0) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  await auditLog({
    firmId: ctx.firmId,
    userId: ctx.userId,
    action: "DELETE",
    entityType: "Document",
    entityId: documentId,
    newValue: { sharesRevoked: revoked },
    req,
  });

  return NextResponse.json({ success: true });
}

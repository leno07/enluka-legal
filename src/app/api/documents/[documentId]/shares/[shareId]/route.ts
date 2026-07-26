import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentSecureSharingEnabled } from "@/lib/feature-flags";
import { canRevokeShare } from "@/lib/document-lifecycle/capabilities";
import { revokeShare } from "@/lib/document-lifecycle/sharing";

/** DELETE /api/documents/[documentId]/shares/[shareId] — revoke immediately. */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string; shareId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentSecureSharingEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!canRevokeShare(user.role)) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId, shareId } = await params;
  try {
    const ctx = createTenantContext(user);
    const ok = await revokeShare({ db: prisma, ctx }, documentId, shareId);
    if (!ok) {
      return NextResponse.json({ error: "Share not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentShare",
      entityId: shareId,
      newValue: { documentId, event: "share_revoked" },
      req,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to revoke share", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

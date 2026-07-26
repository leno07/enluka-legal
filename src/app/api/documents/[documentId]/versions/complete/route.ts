import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { documentCapabilities } from "@/lib/document-workspace/security";
import { completeVersionUpload } from "@/lib/document-lifecycle/versions";
import { versionCompleteSchema } from "@/lib/validators/document-lifecycle";

/** POST /api/documents/[documentId]/versions/complete — promote uploaded version. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!documentCapabilities(user.role).canUpload) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = versionCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);
    const ok = await completeVersionUpload({ db: prisma, ctx }, documentId, parsed.data.versionId);
    if (!ok) {
      return NextResponse.json({ error: "Version not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentVersion",
      entityId: parsed.data.versionId,
      newValue: { documentId, event: "version_activated" },
      req,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to complete version", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

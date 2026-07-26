import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { documentCapabilities } from "@/lib/document-workspace/security";
import { restoreVersion } from "@/lib/document-lifecycle/versions";
import { restoreVersionSchema } from "@/lib/validators/document-lifecycle";

/** POST /api/documents/[documentId]/versions/restore — restore a prior version. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  // Restoring changes the current version — an update-level action.
  if (!documentCapabilities(user.role).canEditMetadata) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = restoreVersionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);
    const result = await restoreVersion({ db: prisma, ctx }, documentId, parsed.data.versionNumber);
    if (!result) {
      return NextResponse.json({ error: "Version not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentVersion",
      entityId: documentId,
      newValue: {
        event: "version_restored",
        from: parsed.data.versionNumber,
        to: result.newVersionNumber,
      },
      req,
    });
    return NextResponse.json({ success: true, newVersionNumber: result.newVersionNumber });
  } catch {
    return NextResponse.json({ error: "Unable to restore version", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

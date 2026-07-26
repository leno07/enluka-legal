import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { downloadFromS3 } from "@/lib/storage";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { documentCapabilities } from "@/lib/document-workspace/security";
import { scanVersion } from "@/lib/document-lifecycle/versions";
import { getConfiguredScanner } from "@/lib/document-lifecycle/malware-scan";

/**
 * POST /api/documents/[documentId]/versions/[versionId]/scan — run the configured
 * malware scanner over a version's object and persist the outcome. Fail-closed:
 * a missing/unconfigured scanner records ERROR (blocked), never CLEAN. The provider
 * reference is recorded; file content is never logged.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string; versionId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!documentCapabilities(user.role).canUpload) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId, versionId } = await params;
  try {
    const ctx = createTenantContext(user);
    const status = await scanVersion(
      { db: prisma, ctx },
      documentId,
      versionId,
      getConfiguredScanner(),
      (bucket, key) => downloadFromS3(bucket, key),
    );
    if (status === null) {
      return NextResponse.json({ error: "Version not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "DocumentVersionScan",
      entityId: versionId,
      newValue: { documentId, scanStatus: status },
      req,
    });
    return NextResponse.json({ scanStatus: status });
  } catch {
    return NextResponse.json({ error: "Unable to scan version", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

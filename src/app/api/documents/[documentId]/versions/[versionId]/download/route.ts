import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { generateDownloadUrl } from "@/lib/storage";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import {
  documentCapabilities,
  isSafeInlinePreview,
  safeContentDisposition,
} from "@/lib/document-workspace/security";
import { resolveVersionForDownload } from "@/lib/document-lifecycle/versions";
import { isMalwareScanningEnabled, canServeScanStatus } from "@/lib/document-lifecycle/malware-scan";

/** GET /api/documents/[documentId]/versions/[versionId]/download — signed URL. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string; versionId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!documentCapabilities(user.role).canDownload) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId, versionId } = await params;
  try {
    const ctx = createTenantContext(user);
    const version = await resolveVersionForDownload({ db: prisma, ctx }, documentId, versionId);
    if (!version) {
      return NextResponse.json({ error: "Version not found", code: "NOT_FOUND" }, { status: 404 });
    }

    // When malware scanning is enabled, an object that is not CLEAN (or SKIPPED)
    // is never served — fail closed for PENDING/INFECTED/ERROR.
    if (isMalwareScanningEnabled() && !canServeScanStatus(version.scanStatus)) {
      return NextResponse.json(
        { error: "This file is not yet available for download", code: "SCAN_PENDING" },
        { status: 409 },
      );
    }
    const requestedPreview = req.nextUrl.searchParams.get("mode") === "preview";
    const inline = requestedPreview && isSafeInlinePreview(version.mimeType);
    const disposition = safeContentDisposition(version.fileName, inline ? "inline" : "attachment");
    const url = await generateDownloadUrl(version.bucket, version.storageKey, 300, {
      contentDisposition: disposition,
      contentType: inline ? version.mimeType : "application/octet-stream",
    });
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "DOWNLOAD",
      entityType: "DocumentVersion",
      entityId: versionId,
      newValue: { documentId, mode: inline ? "preview" : "download" },
      req,
    });
    return NextResponse.json({ url, mode: inline ? "preview" : "download" });
  } catch {
    return NextResponse.json({ error: "Unable to prepare download", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { generateDownloadUrl } from "@/lib/storage";
import { resolveDocumentForDownload } from "@/lib/document-workspace/detail";
import {
  documentCapabilities,
  isSafeInlinePreview,
  safeContentDisposition,
} from "@/lib/document-workspace/security";

/**
 * GET /api/documents/[documentId]/download?mode=preview|download — returns a
 * short-lived presigned URL with a sanitised Content-Disposition. Unsafe preview
 * types are forced to `attachment`. Cross-firm ids get a safe 404. The storage
 * key is resolved server-side and never returned to the browser.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!documentCapabilities(user.role).canDownload) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { documentId } = await params;
  try {
    const ctx = createTenantContext(user);
    const doc = await resolveDocumentForDownload({ db: prisma, ctx }, documentId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const requestedPreview = req.nextUrl.searchParams.get("mode") === "preview";
    const inline = requestedPreview && isSafeInlinePreview(doc.mimeType);
    const disposition = safeContentDisposition(doc.fileName, inline ? "inline" : "attachment");

    const url = await generateDownloadUrl(doc.bucket, doc.storageKey, 300, {
      contentDisposition: disposition,
      contentType: inline ? doc.mimeType : "application/octet-stream",
    });

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "DOWNLOAD",
      entityType: "Document",
      entityId: documentId,
      newValue: { mode: inline ? "preview" : "download" },
      req,
    });

    return NextResponse.json({ url, mode: inline ? "preview" : "download" });
  } catch {
    return NextResponse.json(
      { error: "Unable to prepare download", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

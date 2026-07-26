import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { generateDownloadUrl } from "@/lib/storage";
import { isSafeInlinePreview, safeContentDisposition } from "@/lib/document-workspace/security";
import { auditLog } from "@/lib/audit";
import { getPortalClient } from "@/lib/portal";

/**
 * GET /api/portal/documents/[documentId]/download?mode=preview|download — returns a
 * short-lived presigned URL for a document, but ONLY if that document belongs to a
 * matter of the signed-in client's linked contact. The storage key never reaches
 * the browser; unsafe types are forced to download rather than inline preview.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (user.role !== "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { documentId } = await params;
  try {
    const client = await getPortalClient(user.id, user.firmId);
    if (!client) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const doc = await prisma.document.findFirst({
      where: { id: documentId, matter: { clientId: client.contactId, firmId: user.firmId } },
      select: { fileName: true, mimeType: true, bucket: true, storageKey: true },
    });
    if (!doc) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const inline = req.nextUrl.searchParams.get("mode") === "preview" && isSafeInlinePreview(doc.mimeType);
    const disposition = safeContentDisposition(doc.fileName, inline ? "inline" : "attachment");
    const url = await generateDownloadUrl(doc.bucket, doc.storageKey, 300, {
      contentDisposition: disposition,
      contentType: inline ? doc.mimeType : "application/octet-stream",
    });

    await auditLog({
      firmId: user.firmId,
      userId: user.id,
      action: "DOWNLOAD",
      entityType: "Document",
      entityId: documentId,
      newValue: { via: "client-portal", mode: inline ? "preview" : "download" },
      req,
    });

    return NextResponse.json({ url, mode: inline ? "preview" : "download" });
  } catch {
    return NextResponse.json({ error: "Unable to prepare download", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

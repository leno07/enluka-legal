import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository, TenantScopeError } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { generateUploadUrl } from "@/lib/storage";
import { uploadIntentSchema } from "@/lib/validators/document-workspace";
import {
  isAllowedUpload,
  generateDocumentStorageKey,
  documentCapabilities,
} from "@/lib/document-workspace/security";

/**
 * POST /api/documents/upload-intent — central, hardened upload initiation
 * (Milestone 2C2A). Verifies matter ownership (via the repository), enforces a
 * MIME/extension allow-list and the size limit, generates a SERVER-SIDE storage
 * key, creates the metadata row and returns a short-lived presigned PUT URL. The
 * storage key is NOT returned to the browser.
 */
export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!documentCapabilities(user.role).canUpload) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = uploadIntentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const input = parsed.data;

    // Do not trust the browser MIME alone — extension AND MIME must be allowed.
    if (!isAllowedUpload(input.fileName, input.mimeType)) {
      return NextResponse.json(
        { error: "This file type is not permitted", code: "UNSUPPORTED_FILE_TYPE" },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);
    const bucket = process.env.S3_BUCKET_DOCUMENTS || "documents";
    const storageKey = generateDocumentStorageKey(ctx.firmId, input.matterId, input.fileName);

    // createForMatter verifies the parent matter belongs to the firm (cross-firm
    // → TenantScopeError → safe not-found, no disclosure).
    let documentId: string;
    try {
      const doc = await repo.documents.createForMatter({
        matterId: input.matterId,
        uploadedBy: ctx.userId,
        fileName: input.fileName,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        storageKey,
        bucket,
        category: input.category ?? "OTHER",
        description: input.description ?? null,
      });
      documentId = doc.id;
    } catch (err) {
      if (err instanceof TenantScopeError) {
        return NextResponse.json({ error: "Matter not found", code: "NOT_FOUND" }, { status: 404 });
      }
      throw err;
    }

    // Presigned PUT (short-lived). If this fails after the row was created, the
    // client sees a safe error; a metadata row without an object is surfaced as
    // "Uploaded" but not downloadable — see the operating guide's orphan cleanup.
    const uploadUrl = await generateUploadUrl(bucket, storageKey, input.mimeType, 900);

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPLOAD",
      entityType: "Document",
      entityId: documentId,
      newValue: { category: input.category ?? "OTHER" },
      req,
    });

    // No storageKey/bucket returned to the browser.
    return NextResponse.json({ documentId, uploadUrl }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to start upload", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

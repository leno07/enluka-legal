import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { generateUploadUrl } from "@/lib/storage";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import {
  documentCapabilities,
  isAllowedUpload,
} from "@/lib/document-workspace/security";
import { listVersions, createVersionUploadIntent } from "@/lib/document-lifecycle/versions";
import { versionUploadIntentSchema } from "@/lib/validators/document-lifecycle";

/** GET /api/documents/[documentId]/versions — version history (safe 404). */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  const { documentId } = await params;
  try {
    const ctx = createTenantContext(user);
    const model = await listVersions({ db: prisma, ctx }, documentId);
    if (!model) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json({ error: "Unable to load versions", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/** POST /api/documents/[documentId]/versions — initiate a new version upload. */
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
    const parsed = versionUploadIntentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    if (!isAllowedUpload(parsed.data.fileName, parsed.data.mimeType)) {
      return NextResponse.json(
        { error: "This file type is not permitted", code: "UNSUPPORTED_FILE_TYPE" },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const bucket = process.env.S3_BUCKET_DOCUMENTS || "documents";
    const intent = await createVersionUploadIntent(
      { db: prisma, ctx },
      documentId,
      parsed.data,
      bucket,
    );
    if (!intent) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const uploadUrl = await generateUploadUrl(intent.bucket, intent.storageKey, intent.mimeType, 900);

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPLOAD",
      entityType: "DocumentVersion",
      entityId: intent.versionId,
      newValue: { documentId, versionNumber: intent.versionNumber },
      req,
    });

    // No storageKey/bucket returned to the browser.
    return NextResponse.json(
      { versionId: intent.versionId, versionNumber: intent.versionNumber, uploadUrl },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Unable to start version upload", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

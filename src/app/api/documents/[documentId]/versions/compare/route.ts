import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { downloadFromS3 } from "@/lib/storage";
import { isDocumentVersioningEnabled } from "@/lib/feature-flags";
import { documentCapabilities } from "@/lib/document-workspace/security";
import {
  buildVersionComparison,
  isTextComparable,
  MAX_COMPARE_BYTES,
  type VersionMetaForCompare,
} from "@/lib/document-lifecycle/comparison";

/**
 * GET /api/documents/[documentId]/versions/compare?base=<n>&compare=<n>
 *
 * Metadata comparison is always available; text comparison only for text/plain and
 * text/markdown within a bounded size. Comparison is computed server-side; the
 * document text is never logged. Cross-firm ids get a safe 404.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentVersioningEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!documentCapabilities(user.role).canView) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  const baseNum = Number(req.nextUrl.searchParams.get("base"));
  const compareNum = Number(req.nextUrl.searchParams.get("compare"));
  if (!Number.isInteger(baseNum) || !Number.isInteger(compareNum)) {
    return NextResponse.json({ error: "Invalid versions", code: "VALIDATION_ERROR" }, { status: 400 });
  }

  try {
    const ctx = createTenantContext(user);
    // Firm-scoped through the document's matter.
    const rows = await prisma.documentVersion.findMany({
      where: {
        documentId,
        firmId: ctx.firmId,
        versionNumber: { in: [baseNum, compareNum] },
        document: { matter: { firmId: ctx.firmId } },
        status: { not: "DELETED" },
      },
      select: {
        versionNumber: true,
        originalFileName: true,
        mimeType: true,
        sizeBytes: true,
        checksum: true,
        createdAt: true,
        storageKey: true,
        bucket: true,
        uploadedBy: { select: { firstName: true, lastName: true } },
      },
    });
    const base = rows.find((r) => r.versionNumber === baseNum);
    const compare = rows.find((r) => r.versionNumber === compareNum);
    if (!base || !compare) {
      return NextResponse.json({ error: "Version not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const toMeta = (r: typeof base): VersionMetaForCompare => ({
      versionNumber: r.versionNumber,
      originalFileName: r.originalFileName,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      createdAt: r.createdAt,
      checksum: r.checksum,
      uploadedBy: r.uploadedBy
        ? `${r.uploadedBy.firstName} ${r.uploadedBy.lastName}`.trim()
        : undefined,
    });

    // Read text ONLY for safe formats within the size bound.
    let textContents: { base: string; compare: string } | undefined;
    const bothText = isTextComparable(base.mimeType) && isTextComparable(compare.mimeType);
    const withinBound =
      (base.sizeBytes ?? MAX_COMPARE_BYTES + 1) <= MAX_COMPARE_BYTES &&
      (compare.sizeBytes ?? MAX_COMPARE_BYTES + 1) <= MAX_COMPARE_BYTES;
    if (bothText && withinBound) {
      try {
        const [b, c] = await Promise.all([
          downloadFromS3(base.bucket, base.storageKey),
          downloadFromS3(compare.bucket, compare.storageKey),
        ]);
        textContents = {
          base: b.subarray(0, MAX_COMPARE_BYTES).toString("utf8"),
          compare: c.subarray(0, MAX_COMPARE_BYTES).toString("utf8"),
        };
      } catch {
        textContents = undefined; // degrade to metadata-only
      }
    }

    const model = buildVersionComparison(documentId, toMeta(base), toMeta(compare), textContents);

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "GENERATE",
      entityType: "DocumentComparison",
      entityId: documentId,
      newValue: { base: baseNum, compare: compareNum, textCompared: !!textContents },
      req,
    });

    return NextResponse.json(model);
  } catch {
    return NextResponse.json({ error: "Unable to compare versions", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

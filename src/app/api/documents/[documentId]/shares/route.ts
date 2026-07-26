import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { auditLog } from "@/lib/audit";
import { isDocumentSecureSharingEnabled } from "@/lib/feature-flags";
import { canCreateShare } from "@/lib/document-lifecycle/capabilities";
import { isDocumentOnHold } from "@/lib/document-lifecycle/retention";
import { createShare, listShares } from "@/lib/document-lifecycle/sharing";
import { createShareSchema } from "@/lib/validators/document-lifecycle";

/** GET /api/documents/[documentId]/shares — active + historical shares. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentSecureSharingEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  const { documentId } = await params;
  try {
    const ctx = createTenantContext(user);
    const model = await listShares({ db: prisma, ctx }, documentId);
    if (!model) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json({ error: "Unable to load shares", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

/** POST /api/documents/[documentId]/shares — create a secure link (raw token once). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (!isDocumentSecureSharingEnabled()) {
    return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
  }
  if (!canCreateShare(user.role)) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  const { documentId } = await params;
  try {
    const body = await req.json();
    const parsed = createShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }
    const ctx = createTenantContext(user);

    // A document under legal hold must not be externally shared.
    if (await isDocumentOnHold({ db: prisma, ctx }, documentId)) {
      return NextResponse.json(
        { error: "Document is under legal hold and cannot be shared", code: "LEGAL_HOLD" },
        { status: 409 },
      );
    }

    const created = await createShare({ db: prisma, ctx }, documentId, {
      expiresInDays: parsed.data.expiresInDays,
      maximumDownloads: parsed.data.maximumDownloads,
      recipientEmail: parsed.data.recipientEmail,
      note: parsed.data.note,
    });
    if (!created) {
      return NextResponse.json({ error: "Document not found", code: "NOT_FOUND" }, { status: 404 });
    }

    // Audit records the share id and expiry — NEVER the raw token.
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "SHARE",
      entityType: "DocumentShare",
      entityId: created.shareId,
      newValue: { documentId, event: "share_created", expiresAt: created.expiresAt.toISOString() },
      req,
    });

    // The raw token is returned ONCE here and is never persisted or logged.
    return NextResponse.json(
      { shareId: created.shareId, token: created.token, expiresAt: created.expiresAt.toISOString() },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Unable to create share", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

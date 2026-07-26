import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { hasMinRole } from "@/lib/roles";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { linkContactSchema } from "@/lib/validators/contact";

/**
 * POST /api/matters/[matterId]/client — link a matter to a firm contact
 * (SOLICITOR+). Both the matter and contact must belong to the authenticated
 * firm; a cross-firm contact or matter yields a safe not-found. `clientName` is
 * never rewritten.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!hasMinRole(user.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { matterId } = await params;
  try {
    const body = await req.json();
    const parsed = linkContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);
    const { count } = await repo.linkMatterToContact(matterId, parsed.data.contactId);
    if (count !== 1) {
      // Either the matter or the contact is not in this firm — do not disclose which.
      return NextResponse.json(
        { error: "Matter or client not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "Matter",
      entityId: matterId,
      newValue: { linkedClient: true },
      req,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to link client", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

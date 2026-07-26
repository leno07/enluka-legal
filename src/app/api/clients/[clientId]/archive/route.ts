import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { hasMinRole } from "@/lib/roles";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";

/** POST /api/clients/[clientId]/archive — soft-archive a contact (SOLICITOR+). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ clientId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!hasMinRole(user.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { clientId } = await params;
  try {
    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);
    const { count } = await repo.contacts.archiveById(clientId, new Date());
    if (count !== 1) {
      return NextResponse.json({ error: "Client not found", code: "NOT_FOUND" }, { status: 404 });
    }
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "Contact",
      entityId: clientId,
      newValue: { archived: true },
      req,
    });
    return NextResponse.json({ success: true, archived: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to archive client", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

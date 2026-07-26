import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { hasMinRole } from "@/lib/roles";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { buildClient360 } from "@/lib/client-360/build";
import { updateContactSchema } from "@/lib/validators/contact";

/** GET /api/clients/[clientId] — Client 360 view model (safe 404 cross-firm). */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ clientId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const { clientId } = await params;
  try {
    const ctx = createTenantContext(user);

    // `?view=contact` returns the raw contact DTO (for edit prefill); otherwise
    // the full Client 360 view model. Both are firm-scoped.
    if (req.nextUrl.searchParams.get("view") === "contact") {
      const repo = new TenantRepository(ctx);
      const contact = await repo.contacts.findById(clientId);
      if (!contact) {
        return NextResponse.json({ error: "Client not found", code: "NOT_FOUND" }, { status: 404 });
      }
      return NextResponse.json(contact);
    }

    const model = await buildClient360({ db: prisma, ctx }, clientId);
    if (!model) {
      return NextResponse.json(
        { error: "Client not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load client", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

/** PATCH /api/clients/[clientId] — update a contact (SOLICITOR+, firm-scoped). */
export async function PATCH(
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
    const body = await req.json();
    const parsed = updateContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);

    // Map a nullable JSON address to Prisma's DbNull; leave others as-is.
    const { address, ...rest } = parsed.data;
    const data: Omit<Prisma.ContactUncheckedUpdateInput, "firmId"> = { ...rest };
    if (address !== undefined) {
      data.address = address === null ? Prisma.DbNull : address;
    }

    const { count } = await repo.contacts.updateById(clientId, data);
    if (count !== 1) {
      return NextResponse.json({ error: "Client not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const updated = await repo.contacts.findById(clientId);
    // Audit records which fields changed, not their (PII) values.
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "UPDATE",
      entityType: "Contact",
      entityId: clientId,
      newValue: { fields: Object.keys(parsed.data) },
      req,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Unable to update client", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

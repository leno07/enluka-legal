import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { hasMinRole } from "@/lib/roles";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";
import { auditLog } from "@/lib/audit";
import { buildClientList, parseClientFilters } from "@/lib/client-360/list";
import { createContactSchema } from "@/lib/validators/contact";

/** GET /api/clients — firm-scoped, filtered clients list. */
export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  try {
    const ctx = createTenantContext(user);
    const filters = parseClientFilters(req.nextUrl.searchParams);
    const model = await buildClientList({ db: prisma, ctx }, filters);
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load clients", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

/** POST /api/clients — create a contact (SOLICITOR+). */
export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  if (!hasMinRole(user.role, "SOLICITOR")) {
    return NextResponse.json(
      { error: "Forbidden", code: "FORBIDDEN" },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", code: "VALIDATION_ERROR", details: parsed.error.issues },
        { status: 400 },
      );
    }

    const ctx = createTenantContext(user);
    const repo = new TenantRepository(ctx);
    const contact = await repo.contacts.create({
      type: parsed.data.type,
      displayName: parsed.data.displayName,
      firstName: parsed.data.firstName ?? null,
      lastName: parsed.data.lastName ?? null,
      organisationName: parsed.data.organisationName ?? null,
      email: parsed.data.email ?? null,
      phone: parsed.data.phone ?? null,
      address: parsed.data.address ?? undefined,
    });

    // Audit records the action + type only — no client PII (name/email/phone).
    await auditLog({
      firmId: ctx.firmId,
      userId: ctx.userId,
      action: "CREATE",
      entityType: "Contact",
      entityId: contact.id,
      newValue: { type: contact.type },
      req,
    });

    return NextResponse.json(contact, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to create client", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

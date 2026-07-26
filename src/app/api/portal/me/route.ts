import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";

/**
 * GET /api/portal/me — the signed-in client's own view. Only CLIENT-role users may
 * call it, and it returns ONLY matters and documents belonging to the client's
 * linked contact within their firm. No storage keys or internal fields are exposed.
 */
export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (user.role !== "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const account = await prisma.user.findFirst({
      where: { id: user.id, firmId: user.firmId },
      select: { contactId: true, portalContact: { select: { displayName: true } } },
    });
    const contactId = account?.contactId ?? null;
    if (!contactId) {
      return NextResponse.json({ client: { displayName: `${user.firstName} ${user.lastName}`.trim() }, matters: [], documents: [] });
    }

    const [matters, documents] = await Promise.all([
      prisma.matter.findMany({
        where: { clientId: contactId, firmId: user.firmId },
        select: { id: true, reference: true, title: true, status: true, court: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 50,
      }),
      prisma.document.findMany({
        where: { matter: { clientId: contactId, firmId: user.firmId } },
        select: { id: true, fileName: true, category: true, createdAt: true, matterId: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    return NextResponse.json({
      client: { displayName: account?.portalContact?.displayName ?? `${user.firstName} ${user.lastName}`.trim() },
      matters: matters.map((m) => ({
        id: m.id,
        reference: m.reference,
        title: m.title,
        status: m.status,
        court: m.court ?? undefined,
        updatedAt: m.updatedAt.toISOString(),
      })),
      documents: documents.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        category: d.category,
        matterId: d.matterId,
        uploadedAt: d.createdAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Unable to load your portal", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

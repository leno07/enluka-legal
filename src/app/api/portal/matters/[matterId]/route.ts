import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { getPortalClient } from "@/lib/portal";

/**
 * GET /api/portal/matters/[matterId] — a single matter, scoped to the signed-in
 * client's linked contact. Returns an overview, the client's legal team, a merged
 * progress timeline (key dates plus confirmed court directions) and the documents
 * shared on the matter. A matter that is not the client's returns a safe 404.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (user.role !== "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { matterId } = await params;
  try {
    const client = await getPortalClient(user.id, user.firmId);
    if (!client) {
      return NextResponse.json({ error: "Matter not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const matter = await prisma.matter.findFirst({
      where: { id: matterId, clientId: client.contactId, firmId: user.firmId },
      select: {
        reference: true,
        title: true,
        status: true,
        court: true,
        caseNumber: true,
        description: true,
        createdAt: true,
        updatedAt: true,
        owner: { select: { firstName: true, lastName: true } },
        matterManager: { select: { firstName: true, lastName: true } },
        matterPartner: { select: { firstName: true, lastName: true } },
        clientPartner: { select: { firstName: true, lastName: true } },
        keyDates: {
          select: { title: true, description: true, dueDate: true, status: true, completedAt: true },
          orderBy: { dueDate: "asc" },
        },
        directions: {
          where: { status: { in: ["CONFIRMED", "AMENDED"] }, dueDate: { not: null } },
          select: { title: true, description: true, dueDate: true, status: true },
          orderBy: { dueDate: "asc" },
        },
        documents: {
          select: { id: true, fileName: true, category: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!matter) {
      return NextResponse.json({ error: "Matter not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const team = [
      { role: "Responsible solicitor", person: matter.owner },
      { role: "Matter manager", person: matter.matterManager },
      { role: "Supervising partner", person: matter.matterPartner },
      { role: "Client partner", person: matter.clientPartner },
    ]
      .filter((t) => t.person)
      .map((t) => ({ role: t.role, name: `${t.person!.firstName} ${t.person!.lastName}`.trim() }));

    const timeline = [
      ...matter.keyDates.map((k) => ({
        kind: "key-date" as const,
        title: k.title,
        description: k.description ?? undefined,
        dueDate: k.dueDate.toISOString(),
        status: k.completedAt ? "COMPLETED" : k.status,
      })),
      ...matter.directions.map((d) => ({
        kind: "direction" as const,
        title: d.title,
        description: d.description || undefined,
        dueDate: d.dueDate!.toISOString(),
        status: d.status,
      })),
    ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    return NextResponse.json({
      matter: {
        reference: matter.reference,
        title: matter.title,
        status: matter.status,
        court: matter.court ?? undefined,
        caseNumber: matter.caseNumber ?? undefined,
        description: matter.description ?? undefined,
        openedAt: matter.createdAt.toISOString(),
        updatedAt: matter.updatedAt.toISOString(),
      },
      team,
      timeline,
      documents: matter.documents.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        category: d.category,
        uploadedAt: d.createdAt.toISOString(),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Unable to load this matter", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

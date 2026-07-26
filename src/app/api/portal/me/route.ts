import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { getPortalClient } from "@/lib/portal";

/**
 * GET /api/portal/me — the signed-in client's own view. Only CLIENT-role users may
 * call it, and it returns ONLY matters and documents belonging to the client's
 * linked contact within their firm, plus summary figures and, per matter, a
 * document count and the next scheduled key date. No storage keys are exposed.
 */
export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  if (user.role !== "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const client = await getPortalClient(user.id, user.firmId);
    const fallbackName = `${user.firstName} ${user.lastName}`.trim();
    if (!client) {
      return NextResponse.json({
        client: { displayName: fallbackName },
        summary: { totalMatters: 0, activeMatters: 0, totalDocuments: 0, nextKeyDate: null },
        matters: [],
        documents: [],
      });
    }
    const { contactId } = client;
    const scope = { clientId: contactId, firmId: user.firmId };

    const [matters, documents, upcomingKeyDates] = await Promise.all([
      prisma.matter.findMany({
        where: scope,
        select: {
          id: true,
          reference: true,
          title: true,
          status: true,
          court: true,
          updatedAt: true,
          _count: { select: { documents: true } },
          keyDates: {
            where: { completedAt: null, dueDate: { gte: startOfToday() } },
            select: { title: true, dueDate: true, status: true },
            orderBy: { dueDate: "asc" },
            take: 1,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 50,
      }),
      prisma.document.findMany({
        where: { matter: scope },
        select: { id: true, fileName: true, category: true, createdAt: true, matterId: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.keyDate.findMany({
        where: { matter: scope, completedAt: null, dueDate: { gte: startOfToday() } },
        select: { title: true, dueDate: true, matter: { select: { reference: true } } },
        orderBy: { dueDate: "asc" },
        take: 1,
      }),
    ]);

    const activeMatters = matters.filter((m) => m.status === "ACTIVE").length;
    const nextKeyDate = upcomingKeyDates[0]
      ? {
          title: upcomingKeyDates[0].title,
          dueDate: upcomingKeyDates[0].dueDate.toISOString(),
          matterReference: upcomingKeyDates[0].matter.reference,
        }
      : null;

    return NextResponse.json({
      client: { displayName: client.displayName ?? fallbackName },
      summary: {
        totalMatters: matters.length,
        activeMatters,
        totalDocuments: documents.length,
        nextKeyDate,
      },
      matters: matters.map((m) => ({
        id: m.id,
        reference: m.reference,
        title: m.title,
        status: m.status,
        court: m.court ?? undefined,
        updatedAt: m.updatedAt.toISOString(),
        documentCount: m._count.documents,
        nextKeyDate: m.keyDates[0]
          ? { title: m.keyDates[0].title, dueDate: m.keyDates[0].dueDate.toISOString(), status: m.keyDates[0].status }
          : null,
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

function startOfToday(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { generateDownloadUrl } from "@/lib/storage";
import { createTenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string; documentId: string }> }
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const { matterId, documentId } = await params;

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      matterId,
      matter: { firmId: user.firmId },
    },
    include: {
      uploader: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json(document);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string; documentId: string }> }
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const { matterId, documentId } = await params;

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      matterId,
      matter: { firmId: user.firmId },
    },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  // Firm-scoped delete: the mutation itself matches id + authenticated firmId
  // (via matter.firmId), so it no longer relies solely on the find-check above.
  const repo = new TenantRepository(createTenantContext(user));
  const { count } = await repo.documents.deleteById(documentId);
  if (count === 0) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

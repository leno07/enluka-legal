import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { listIndexedDocuments } from "@/lib/ai/retrieval/retrieval-service";

/**
 * GET /api/ai/matters/[matterId]/indexed-documents — the matter's indexed document
 * versions (those that can be analysed). Firm-scoped; gated by
 * ai_document_intelligence; internal roles only.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ matterId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  if (ctx.role === "CLIENT") return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  if (!isFeatureEnabled("ai_document_intelligence", ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  const { matterId } = await params;
  try {
    const documents = await listIndexedDocuments(prisma, ctx, matterId);
    return NextResponse.json({ documents });
  } catch {
    return NextResponse.json({ error: "Unable to load documents", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

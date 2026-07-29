import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { listSavedItems } from "@/lib/legal-research/repository";

/** GET /api/research/saved — the firm's saved authorities (optional ?matterId). */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  const matterId = req.nextUrl.searchParams.get("matterId") ?? undefined;
  try {
    const saved = await listSavedItems(prisma, ctx, { matterId });
    return NextResponse.json({ saved });
  } catch {
    return NextResponse.json({ error: "Unable to load saved research", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

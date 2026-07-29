import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { listCitationReviews } from "@/lib/legal-research/repository";

/** GET /api/research/citations — memo citations for review, firm-scoped. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  try {
    const citations = await listCitationReviews(prisma, ctx);
    return NextResponse.json({ citations });
  } catch {
    return NextResponse.json({ error: "Unable to load citations", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

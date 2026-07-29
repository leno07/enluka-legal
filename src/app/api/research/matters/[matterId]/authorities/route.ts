import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { listAuthoritiesByMatter, listResearchRequests } from "@/lib/legal-research/repository";

/**
 * GET /api/research/matters/[matterId]/authorities — research linked to a matter.
 *
 * Matter access is enforced: the matter must belong to the authenticated firm, or
 * a non-disclosing 404 is returned. System Administrators are already excluded by
 * the research capability gate.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, context: { params: Promise<{ matterId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  const { matterId } = await context.params;

  try {
    // Matter-access enforcement: the matter must belong to this firm.
    const matter = await prisma.matter.findFirst({ where: { id: matterId, firmId: ctx.firmId }, select: { id: true } });
    if (!matter) {
      return NextResponse.json({ error: "Not found", code: "NOT_FOUND" }, { status: 404 });
    }
    const [authorities, requests] = await Promise.all([
      listAuthoritiesByMatter(prisma, ctx, matterId),
      listResearchRequests(prisma, ctx, { limit: 100 }),
    ]);
    const matterRequests = requests.filter((r) => r.matterId === matterId);
    return NextResponse.json({ authorities, requests: matterRequests });
  } catch {
    return NextResponse.json({ error: "Unable to load matter research", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

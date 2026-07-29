import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { listMemosAwaitingReview } from "@/lib/legal-research/repository";

/**
 * GET /api/research/memos — the firm's research memos awaiting human review.
 *
 * Gated by the legal_research_workspace flag and the research capability
 * (matter.confidentialContent), which excludes System Administrators. Firm-scoped
 * via the trusted TenantContext; returns explicit DTOs only.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) {
    return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });
  }

  try {
    const memos = await listMemosAwaitingReview(prisma, ctx);
    return NextResponse.json({ memos });
  } catch {
    return NextResponse.json({ error: "Unable to load memos", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

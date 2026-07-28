import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { reviewConflictCandidate } from "@/lib/ai/conflict-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/conflict-candidates/[candidateId]/review — a human clears, confirms
 * or waives a potential conflict. Gated by ai_intake; solicitors and above. The AI
 * never decides a conflict is cleared.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({ decision: z.enum(["CLEAR", "CONFLICT", "WAIVE"]), reason: z.string().max(2000).optional() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ candidateId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  if (!isFeatureEnabled("ai_intake", ctx)) return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  if (!hasMinRole(ctx.role, "SOLICITOR")) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const { candidateId } = await params;
  let body: z.infer<typeof BodySchema>;
  try { body = BodySchema.parse(await req.json()); } catch { return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 }); }
  try {
    const result = await reviewConflictCandidate(
      { db: prisma, audit: async (e) => auditLog({ firmId: e.firmId, userId: e.userId, action: "CONFIRM", entityType: "AiConflictCandidate", entityId: candidateId, newValue: { event: e.event, ...e.detail }, req }) },
      { tenant: ctx, candidateId, decision: body.decision, reason: body.reason },
    );
    if (!result.ok) return NextResponse.json({ error: result.error.message, code: result.error.code }, { status: aiErrorStatus(result.error.code as AiErrorCode) });
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Review failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

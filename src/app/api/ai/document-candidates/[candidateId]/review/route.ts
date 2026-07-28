import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { reviewDocumentCandidate } from "@/lib/ai/document-review-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/document-candidates/[candidateId]/review — a human accepts or
 * rejects an atomic document candidate. ACCEPT executes a safe ordinary action
 * (apply a classification, or record a matter note). Gated by ai_actions;
 * solicitors and above. The model never mutates domain data.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  decision: z.enum(["ACCEPT", "REJECT"]),
  editedLabel: z.string().max(500).optional(),
  editedDetail: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ candidateId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  if (!isFeatureEnabled("ai_actions", ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { candidateId } = await params;
  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const result = await reviewDocumentCandidate(
      {
        db: prisma,
        audit: async (e) =>
          auditLog({
            firmId: e.firmId,
            userId: e.userId,
            action: e.event.includes("accepted") ? "CONFIRM" : "UPDATE",
            entityType: "AiDocumentCandidate",
            entityId: candidateId,
            newValue: { event: e.event, ...e.detail },
            req,
          }),
      },
      { tenant: ctx, candidateId, decision: body.decision, editedLabel: body.editedLabel, editedDetail: body.editedDetail },
    );
    if (!result.ok) return NextResponse.json({ error: result.error.message, code: result.error.code }, { status: aiErrorStatus(result.error.code as AiErrorCode) });
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Review failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

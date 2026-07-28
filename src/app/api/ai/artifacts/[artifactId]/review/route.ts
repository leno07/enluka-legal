import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isPrivateMatterAiEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { reviewArtifact } from "@/lib/ai/review-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/artifacts/[artifactId]/review — approve or reject an AI artifact.
 * Firm-scoped; gated by private_matter_ai; solicitor+. Records the reviewer and
 * time and audits the decision. Approval does NOT perform any action itself.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ artifactId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  if (!isPrivateMatterAiEnabled(ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  const { artifactId } = await params;
  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const result = await reviewArtifact(
      {
        db: prisma,
        audit: async (e) =>
          auditLog({
            firmId: e.firmId,
            userId: e.userId,
            action: e.decision === "APPROVE" ? "CONFIRM" : "UPDATE",
            entityType: "AiArtifact",
            entityId: e.artifactId,
            newValue: { decision: e.decision, runId: e.runId },
            req,
          }),
      },
      { tenant: ctx, artifactId, decision: body.decision, note: body.note },
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Review failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { acceptArtifactAction } from "@/lib/ai/action-executor";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/artifacts/[artifactId]/accept — a human accepts an APPROVED AI
 * artifact and an ordinary application service performs a SAFE, allow-listed
 * action (currently: save the output as a matter note). Gated by the ai_actions
 * capability and restricted to solicitors and above. The model never acts.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  actionType: z.string().min(1),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ artifactId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  if (!isFeatureEnabled("ai_actions", ctx)) {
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
    const result = await acceptArtifactAction(
      {
        db: prisma,
        audit: async (e) =>
          auditLog({
            firmId: e.firmId,
            userId: e.userId,
            action: "CREATE",
            entityType: "MatterNote",
            entityId: e.resultId,
            newValue: { via: "ai-action", actionType: e.actionType, artifactId: e.artifactId },
            req,
          }),
      },
      { tenant: ctx, artifactId, actionType: body.actionType },
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Action failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

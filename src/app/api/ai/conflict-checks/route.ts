import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createGateway } from "@/lib/ai/gateway-factory";
import { runConflictCheck, type ConflictDeps } from "@/lib/ai/conflict-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/conflict-checks — run a conflict check for an enquiry. Provide
 * party `names` and/or `enquiryText` (from which the AI extracts names). A
 * deterministic search matches them against existing parties; a human clears each.
 * Gated by ai_intake; solicitors and above. The AI never clears a conflict.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  matterId: z.string().optional(),
  names: z.array(z.string().min(1).max(200)).max(100).optional(),
  enquiryText: z.string().max(20000).optional(),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  if (!isFeatureEnabled("ai_intake", ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  const deps: ConflictDeps = {
    db: prisma,
    run: {
      gateway: createGateway(),
      store: createPrismaAiStore(prisma),
      isPrivateMatterAiEnabled: () => true,
      audit: async (e) => auditLog({ firmId: e.firmId, userId: e.userId, action: "GENERATE", entityType: "AiRun", entityId: e.runId, newValue: { event: e.event, task: e.task }, req }),
    },
    audit: async (e) => auditLog({ firmId: e.firmId, userId: e.userId, action: "PARSE", entityType: "AiConflictCheck", entityId: String(e.detail.checkId ?? ""), newValue: { event: e.event, ...e.detail }, req }),
  };

  try {
    const result = await runConflictCheck(deps, { tenant: ctx, matterId: body.matterId, names: body.names, enquiryText: body.enquiryText });
    if (!result.ok) return NextResponse.json({ error: result.error.message, code: result.error.code }, { status: aiErrorStatus(result.error.code as AiErrorCode) });
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Conflict check failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

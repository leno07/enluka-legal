import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isPrivateMatterAiEnabled } from "@/lib/feature-flags";
import { auditLog } from "@/lib/audit";
import { runAi } from "@/lib/ai/run-service";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import { buildMatterContext } from "@/lib/ai/matter-context";
import { listRecentChunks } from "@/lib/ai/retrieval/retrieval-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";
import type { AiTask } from "@/lib/ai/contracts";

/**
 * POST /api/ai/runs — execute a governed AI run. Milestone 3A supports the
 * executable matter_summary task only. Gated by private_matter_ai. The model
 * never writes to domain tables; only ai_* governance tables are written.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  task: z.enum([
    "MATTER_SUMMARY",
    "DOCUMENT_SUMMARY",
    "MATTER_QUESTION",
    "CLIENT_UPDATE_DRAFT",
    "CHRONOLOGY_PROPOSAL",
    "DEADLINE_CANDIDATE",
    "BILLING_PROPOSAL",
  ]),
  promptKey: z.string().min(1),
  matterId: z.string().min(1),
  requestedModel: z.string().optional(),
  input: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const ctx = createTenantContext(user);
  if (ctx.role === "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  if (!isPrivateMatterAiEnabled(ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    // Prefer indexed source content (Milestone 3B); fall back to matter metadata.
    let context = await listRecentChunks(prisma, ctx, body.matterId, 12);
    if (context.length === 0) {
      context = [...(await buildMatterContext(prisma, ctx, body.matterId))];
    }
    const result = await runAi(
      {
        gateway: createDefaultGateway(),
        store: createPrismaAiStore(prisma),
        isPrivateMatterAiEnabled: () => true, // already checked above for this tenant
        audit: async (e) =>
          auditLog({
            firmId: e.firmId,
            userId: e.userId,
            action: "GENERATE",
            entityType: "AiRun",
            entityId: e.runId,
            newValue: { event: e.event, task: e.task },
            req,
          }),
      },
      {
        tenant: ctx,
        task: body.task as AiTask,
        promptKey: body.promptKey,
        requestedModel: body.requestedModel,
        input: { matterId: body.matterId, ...body.input },
        context,
        matterId: body.matterId,
      },
    );

    if (!result.ok) {
      const status = aiErrorStatus(result.error.code as AiErrorCode);
      return NextResponse.json({ error: result.error.message, code: result.error.code }, { status });
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "AI run failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

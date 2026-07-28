import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { auditLog } from "@/lib/audit";
import { askCopilot, getCopilotHistory } from "@/lib/ai/copilot-service";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * Matter Copilot — governed, source-grounded Q&A over a matter's authorised
 * sources. Gated by ai_matter_copilot (which requires private_matter_ai). Every
 * answer is source-linked and human-review-required; the model never acts.
 *
 *   POST /api/ai/copilot        { matterId, question, sessionId? }
 *   GET  /api/ai/copilot?sessionId=...
 */
export const dynamic = "force-dynamic";

const AskSchema = z.object({
  matterId: z.string().min(1),
  question: z.string().min(1).max(2000),
  sessionId: z.string().optional(),
});

function guard(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return { error: user };
  const ctx = createTenantContext(user);
  if (ctx.role === "CLIENT") {
    return { error: NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 }) };
  }
  if (!isFeatureEnabled("ai_matter_copilot", ctx)) {
    return { error: NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 }) };
  }
  return { ctx };
}

export async function POST(req: NextRequest) {
  const g = guard(req);
  if (g.error) return g.error;
  const ctx = g.ctx;

  let body: z.infer<typeof AskSchema>;
  try {
    body = AskSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const result = await askCopilot(
      {
        db: prisma,
        run: {
          gateway: createDefaultGateway(),
          store: createPrismaAiStore(prisma),
          isPrivateMatterAiEnabled: () => true,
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
      },
      { tenant: ctx, matterId: body.matterId, question: body.question, sessionId: body.sessionId },
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Copilot request failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const g = guard(req);
  if (g.error) return g.error;
  const ctx = g.ctx;

  const sessionId = req.nextUrl.searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId is required", code: "INVALID_INPUT" }, { status: 400 });
  }
  try {
    const result = await getCopilotHistory(prisma, ctx, sessionId);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Unable to load conversation", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

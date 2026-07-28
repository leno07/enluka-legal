import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createGateway } from "@/lib/ai/gateway-factory";
import { extractDeadlineCandidates, listDeadlineCandidates, type DeadlineDeps } from "@/lib/ai/deadline-candidate-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * Deadline Validation Studio — extract and list AI deadline candidates for a
 * matter. Gated by ai_document_intelligence and restricted to solicitors and
 * above. The model only extracts; dates are calculated deterministically and a
 * human validates before any key date is created.
 *
 *   POST /api/ai/matters/[matterId]/deadline-candidates   (extract)
 *   GET  /api/ai/matters/[matterId]/deadline-candidates   (list)
 */
export const dynamic = "force-dynamic";

function guard(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return { error: user };
  const ctx = createTenantContext(user);
  if (!isFeatureEnabled("ai_document_intelligence", ctx)) {
    return { error: NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 }) };
  }
  if (!hasMinRole(ctx.role, "SOLICITOR")) {
    return { error: NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 }) };
  }
  return { ctx };
}

function deadlineDeps(req: NextRequest): DeadlineDeps {
  return {
    db: prisma,
    run: {
      gateway: createGateway(),
      store: createPrismaAiStore(prisma),
      isPrivateMatterAiEnabled: () => true,
      audit: async (e) =>
        auditLog({ firmId: e.firmId, userId: e.userId, action: "GENERATE", entityType: "AiRun", entityId: e.runId, newValue: { event: e.event, task: e.task }, req }),
    },
    audit: async (e) =>
      auditLog({ firmId: e.firmId, userId: e.userId, action: "PARSE", entityType: "AiDeadlineCandidate", entityId: String(e.detail.matterId ?? ""), newValue: { event: e.event, ...e.detail }, req }),
  };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ matterId: string }> }) {
  const g = guard(req);
  if (g.error) return g.error;
  const { matterId } = await params;
  try {
    const result = await extractDeadlineCandidates(deadlineDeps(req), { tenant: g.ctx, matterId });
    if (!result.ok) {
      return NextResponse.json({ error: result.error.message, code: result.error.code }, { status: aiErrorStatus(result.error.code as AiErrorCode) });
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Extraction failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ matterId: string }> }) {
  const g = guard(req);
  if (g.error) return g.error;
  const { matterId } = await params;
  try {
    const candidates = await listDeadlineCandidates(prisma, g.ctx, matterId);
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "Unable to load candidates", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

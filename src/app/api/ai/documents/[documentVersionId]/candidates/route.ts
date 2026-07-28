import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { auditLog } from "@/lib/audit";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createGateway } from "@/lib/ai/gateway-factory";
import { analyzeDocumentVersion, listDocumentCandidates, type DocumentReviewDeps } from "@/lib/ai/document-review-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * Document Intelligence Review — extract and list atomic candidates for a document
 * version. Gated by ai_document_intelligence; internal roles only (not CLIENT).
 * The model only extracts; a human reviews each candidate.
 *
 *   POST /api/ai/documents/[documentVersionId]/candidates   { matterId, documentId }
 *   GET  /api/ai/documents/[documentVersionId]/candidates
 */
export const dynamic = "force-dynamic";

const AnalyzeBody = z.object({ matterId: z.string().min(1), documentId: z.string().min(1) });

function guard(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return { error: user };
  const ctx = createTenantContext(user);
  if (ctx.role === "CLIENT") return { error: NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 }) };
  if (!isFeatureEnabled("ai_document_intelligence", ctx)) {
    return { error: NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 }) };
  }
  return { ctx };
}

function deps(req: NextRequest): DocumentReviewDeps {
  return {
    db: prisma,
    run: {
      gateway: createGateway(),
      store: createPrismaAiStore(prisma),
      isPrivateMatterAiEnabled: () => true,
      audit: async (e) => auditLog({ firmId: e.firmId, userId: e.userId, action: "GENERATE", entityType: "AiRun", entityId: e.runId, newValue: { event: e.event, task: e.task }, req }),
    },
    audit: async (e) => auditLog({ firmId: e.firmId, userId: e.userId, action: "PARSE", entityType: "AiDocumentCandidate", entityId: String(e.detail.documentVersionId ?? ""), newValue: { event: e.event, ...e.detail }, req }),
  };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ documentVersionId: string }> }) {
  const g = guard(req);
  if (g.error) return g.error;
  const { documentVersionId } = await params;
  let body: z.infer<typeof AnalyzeBody>;
  try {
    body = AnalyzeBody.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }
  try {
    const result = await analyzeDocumentVersion(deps(req), { tenant: g.ctx, matterId: body.matterId, documentId: body.documentId, documentVersionId });
    if (!result.ok) return NextResponse.json({ error: result.error.message, code: result.error.code }, { status: aiErrorStatus(result.error.code as AiErrorCode) });
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Analysis failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ documentVersionId: string }> }) {
  const g = guard(req);
  if (g.error) return g.error;
  const { documentVersionId } = await params;
  try {
    const candidates = await listDocumentCandidates(prisma, g.ctx, documentVersionId);
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "Unable to load candidates", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

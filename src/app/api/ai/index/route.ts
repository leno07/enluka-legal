import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { indexDocumentVersion, type DocumentTextSource } from "@/lib/ai/retrieval/indexing-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * POST /api/ai/index — index an ACTIVE document version's extracted text into the
 * permission-filtered retrieval index. Gated by ai_document_intelligence and
 * restricted to supervisory roles. The version must belong to the caller's firm.
 *
 * Automated text EXTRACTION (download from storage + parse) is a deferred
 * connector; this endpoint accepts already-extracted text so indexing/retrieval
 * can be exercised now. It never fetches another firm's data.
 */
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  documentId: z.string().min(1),
  documentVersionId: z.string().min(1),
  matterId: z.string().optional(),
  text: z.string().min(1).max(1_000_000),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  if (!isFeatureEnabled("ai_document_intelligence", ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SUPERVISOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "INVALID_INPUT" }, { status: 400 });
  }

  const source: DocumentTextSource = { getText: async () => body.text };

  try {
    const result = await indexDocumentVersion(
      prisma,
      ctx,
      { documentId: body.documentId, documentVersionId: body.documentVersionId, matterId: body.matterId },
      source,
    );
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Indexing failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

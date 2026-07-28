import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isPrivateMatterAiEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { getArtifactDetail } from "@/lib/ai/review-service";
import { aiErrorStatus, type AiErrorCode } from "@/lib/ai/domain-error";

/**
 * GET /api/ai/artifacts/[artifactId] — an AI artifact for review, with its
 * sources and provenance. Firm-scoped; gated by private_matter_ai; solicitor+.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ artifactId: string }> }) {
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
  try {
    const result = await getArtifactDetail(prisma, ctx, artifactId);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error.message, code: result.error.code },
        { status: aiErrorStatus(result.error.code as AiErrorCode) },
      );
    }
    return NextResponse.json(result.value);
  } catch {
    return NextResponse.json({ error: "Unable to load artifact", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

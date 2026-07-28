import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isPrivateMatterAiEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { listPendingReviews } from "@/lib/ai/review-service";

/**
 * GET /api/ai/reviews — the firm's queue of AI artifacts awaiting human review.
 * Gated by private_matter_ai and restricted to solicitors and above.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  if (!isPrivateMatterAiEnabled(ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const pending = await listPendingReviews(prisma, ctx);
    return NextResponse.json({ pending });
  } catch {
    return NextResponse.json({ error: "Unable to load reviews", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { listConflictCandidates } from "@/lib/ai/conflict-service";

/** GET /api/ai/conflict-checks/[checkId]/candidates — potential conflicts, firm-scoped. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ checkId: string }> }) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  if (!isFeatureEnabled("ai_intake", ctx)) return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  if (!hasMinRole(ctx.role, "SOLICITOR")) return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  const { checkId } = await params;
  try {
    const candidates = await listConflictCandidates(prisma, ctx, checkId);
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ error: "Unable to load candidates", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

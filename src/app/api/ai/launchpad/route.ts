import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { buildLaunchpadState } from "@/lib/ai/launchpad";

/**
 * GET /api/ai/launchpad?surface=matter&matterId=... — governed AI Launchpad
 * state. Gated by the ai_launchpad capability (which itself requires the
 * private_matter_ai parent). Firm-scoped; CLIENT role is refused.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const ctx = createTenantContext(user);
  if (ctx.role === "CLIENT") {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }
  if (!isFeatureEnabled("ai_launchpad", ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }

  const surface = req.nextUrl.searchParams.get("surface") ?? "default";
  const matterId = req.nextUrl.searchParams.get("matterId") ?? undefined;

  try {
    const state = await buildLaunchpadState(prisma, ctx, { name: surface, matterId });
    return NextResponse.json(state);
  } catch {
    return NextResponse.json({ error: "Unable to load AI Launchpad", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

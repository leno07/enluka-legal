import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { isPrivateMatterAiEnabled } from "@/lib/feature-flags";
import { hasMinRole } from "@/lib/roles";
import { buildGovernanceView } from "@/lib/ai/governance";

/**
 * GET /api/ai/governance — read-only AI Governance Centre data. Gated by
 * private_matter_ai and restricted to supervisory roles. Firm-scoped; exposes no
 * secrets, confidential prompts or client content.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const ctx = createTenantContext(user);
  if (!isPrivateMatterAiEnabled(ctx)) {
    return NextResponse.json({ error: "Not enabled", code: "FEATURE_DISABLED" }, { status: 404 });
  }
  if (!hasMinRole(ctx.role, "SUPERVISOR")) {
    return NextResponse.json({ error: "Forbidden", code: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const view = await buildGovernanceView(prisma, ctx);
    return NextResponse.json(view);
  } catch {
    return NextResponse.json({ error: "Unable to load AI governance", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

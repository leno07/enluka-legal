import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { resolveProviderEntitlements } from "@/lib/legal-research/repository";
import { registeredProviders } from "@/lib/legal-research/providers";
import { buildProviderAccess } from "@/lib/legal-research/provider-access";

/**
 * GET /api/research/providers — provider access for the firm/user, without
 * exposing credentials. A feature flag never creates an entitlement.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  try {
    const entitlements = await resolveProviderEntitlements(prisma, ctx);
    const providers = buildProviderAccess(registeredProviders(), {
      firmId: ctx.firmId, userId: ctx.userId, role: ctx.role, matterId: null, entitlements,
    });
    return NextResponse.json({ providers });
  } catch {
    return NextResponse.json({ error: "Unable to load providers", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { resolveProviderEntitlements } from "@/lib/legal-research/repository";
import { registeredProviders } from "@/lib/legal-research/providers";
import { runResearchSearch } from "@/lib/legal-research/research-service";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import type { LegalResearchContext, ResearchJurisdiction } from "@/lib/legal-research/contracts";

/**
 * POST /api/research/search — run a governed search across entitled providers.
 *
 * Fixture-backed in this build (Find Case Law fixture + link-out; commercial
 * providers report their unavailable state). Firm/user entitlements are resolved
 * server-side; only allow-listed search fields leave to a provider; results are
 * kept per provider and never claimed exhaustive.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  queryText: z.string().min(1).max(500),
  jurisdiction: z.string().max(16).optional(),
  matterId: z.string().max(64).optional(),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid input", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const entitlements = await resolveProviderEntitlements(prisma, ctx);
    const researchContext: LegalResearchContext = {
      firmId: ctx.firmId,
      userId: ctx.userId,
      role: ctx.role,
      matterId: parsed.matterId ?? null,
      entitlements,
    };
    const result = await runResearchSearch({
      workspace: buildWorkspaceContext(ctx),
      providers: registeredProviders(),
      request: { queryText: parsed.queryText, jurisdiction: parsed.jurisdiction as ResearchJurisdiction | undefined },
      context: researchContext,
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Search failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

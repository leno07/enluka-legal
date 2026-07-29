import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { listResearchRequests, createResearchRequest, recordResearchAudit } from "@/lib/legal-research/repository";

/** GET/POST /api/research/requests — list or create research requests, firm-scoped. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  const state = req.nextUrl.searchParams.get("state") ?? undefined;
  try {
    const requests = await listResearchRequests(prisma, ctx, { state });
    return NextResponse.json({ requests });
  } catch {
    return NextResponse.json({ error: "Unable to load requests", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

const createSchema = z.object({
  questionText: z.string().min(1).max(2000),
  jurisdiction: z.string().max(16).optional(),
  matterId: z.string().max(64).optional(),
  priority: z.string().max(16).optional(),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);
  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });

  let parsed: z.infer<typeof createSchema>;
  try {
    parsed = createSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid input", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const request = await createResearchRequest(prisma, ctx, {
      questionText: parsed.questionText,
      jurisdiction: parsed.jurisdiction ?? null,
      matterId: parsed.matterId ?? null,
      priority: parsed.priority ?? null,
    });
    await recordResearchAudit(prisma, ctx, { action: "RESEARCH_REQUEST_CREATED", entityType: "LegalResearchRequest", entityId: request.id });
    return NextResponse.json({ request }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create request", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { researchAccessDecision } from "@/lib/legal-research/route-guard";
import { createResearchQuery } from "@/lib/legal-research/repository";

/**
 * POST /api/research/queries — record a research question for the firm.
 *
 * Gated by the legal_research_workspace flag and the research capability. Input is
 * validated; the query is firm-scoped to the trusted TenantContext. No confidential
 * matter content is required or stored beyond the question and optional matter id.
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  questionText: z.string().min(1).max(2000),
  jurisdiction: z.string().max(16).optional(),
  matterId: z.string().max(64).optional(),
});

export async function POST(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  const ctx = createTenantContext(user);

  const decision = researchAccessDecision(ctx);
  if (!decision.allowed) {
    return NextResponse.json({ error: decision.code, code: decision.code }, { status: decision.status });
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid input", code: "INVALID_INPUT" }, { status: 400 });
  }

  try {
    const query = await createResearchQuery(prisma, ctx, {
      questionText: parsed.questionText,
      jurisdiction: parsed.jurisdiction ?? null,
      matterId: parsed.matterId ?? null,
    });
    return NextResponse.json({ query }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create query", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

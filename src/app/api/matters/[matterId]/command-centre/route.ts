import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { buildMatterCommandCentre } from "@/lib/matter-command-centre/build";

/**
 * Matter Command Centre API (Milestone 2B). Builds the firm-scoped view model
 * server-side. A cross-firm or missing matter returns the existing safe 404 and
 * never reveals whether the matter exists in another firm. No stack/Prisma
 * detail is exposed on error.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string }> },
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  const { matterId } = await params;

  try {
    const ctx = createTenantContext(user);
    const model = await buildMatterCommandCentre({ db: prisma, ctx }, matterId);
    if (!model) {
      return NextResponse.json({ error: "Matter not found" }, { status: 404 });
    }
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load the matter" },
      { status: 500 },
    );
  }
}

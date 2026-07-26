import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { buildWorkQueue } from "@/lib/work-queue/build";
import { parseWorkQueueFilters } from "@/lib/work-queue/filters";

/**
 * Work Queue API (Milestone 2B). Builds the firm-scoped view model server-side
 * from the authenticated TenantContext. No tenant identity is accepted from the
 * request; errors return a generic message with no Prisma/stack detail.
 */
export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  try {
    const ctx = createTenantContext(user);
    const filters = parseWorkQueueFilters(req.nextUrl.searchParams);
    const model = await buildWorkQueue({ db: prisma, ctx }, filters);
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load the work queue" },
      { status: 500 },
    );
  }
}

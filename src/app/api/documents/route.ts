import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { createTenantContext } from "@/lib/tenant-context";
import { buildDocumentWorkspace } from "@/lib/document-workspace/build";
import { parseDocumentFilters } from "@/lib/document-workspace/filters";

/** GET /api/documents — firm-scoped, filtered, paginated Document Workspace. */
export async function GET(req: NextRequest) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;
  try {
    const ctx = createTenantContext(user);
    const filters = parseDocumentFilters(req.nextUrl.searchParams);
    const model = await buildDocumentWorkspace({ db: prisma, ctx }, filters);
    return NextResponse.json(model);
  } catch {
    return NextResponse.json(
      { error: "Unable to load documents", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

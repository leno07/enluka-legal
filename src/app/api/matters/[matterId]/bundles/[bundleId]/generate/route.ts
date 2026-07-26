import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { hasMinRole } from "@/lib/roles";
import { auditLog } from "@/lib/audit";
import { createTenantContext } from "@/lib/tenant-context";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { requestBundleGeneration } from "@/lib/bundle-service";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ matterId: string; bundleId: string }> }
) {
  const user = requireAuth(req);
  if (user instanceof NextResponse) return user;

  // RBAC — always enforced, regardless of the feature flag.
  if (!hasMinRole(user.role, "SOLICITOR")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { matterId, bundleId } = await params;

  // Trusted tenant context — firm-scoped read of the bundle.
  const ctx = createTenantContext(user);

  const bundle = await prisma.bundle.findFirst({
    where: { id: bundleId, matterId, matter: { firmId: ctx.firmId } },
    include: { documents: { select: { id: true } } },
  });

  if (!bundle) {
    return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
  }
  if (bundle.documents.length === 0) {
    return NextResponse.json(
      { error: "Bundle has no documents" },
      { status: 400 }
    );
  }
  if (bundle.status === "GENERATING") {
    return NextResponse.json(
      { error: "Bundle is already being generated" },
      { status: 409 }
    );
  }

  // Feature flag controls ONLY the async execution path — never auth/RBAC/tenancy.
  if (!isFeatureEnabled("async_bundle", { firmId: ctx.firmId, role: ctx.role })) {
    // Safe OFF behaviour: do not start generation and do not leave the bundle
    // stuck in GENERATING (the previous incomplete behaviour). Report disabled.
    return NextResponse.json(
      {
        error: "Asynchronous bundle generation is not enabled",
        code: "ASYNC_BUNDLE_DISABLED",
      },
      { status: 503 }
    );
  }

  // Transactionally mark GENERATING and record the outbox event (no synchronous
  // file work here). The dispatcher publishes it to the worker after commit.
  const result = await requestBundleGeneration(prisma, ctx, { matterId, bundleId });
  if (!result) {
    return NextResponse.json({ error: "Bundle not found" }, { status: 404 });
  }

  await auditLog({
    firmId: ctx.firmId,
    userId: ctx.userId,
    action: "GENERATE",
    entityType: "Bundle",
    entityId: bundleId,
    newValue: { status: "GENERATING", documentCount: bundle.documents.length },
    req,
  });

  return NextResponse.json(
    {
      message: "Bundle generation accepted",
      bundleId,
      status: "GENERATING",
    },
    { status: 202 }
  );
}

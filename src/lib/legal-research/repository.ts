import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import type { ProviderEntitlementSet } from "./contracts";

/**
 * Legal-research persistence (Milestone 3Q, Gate A s.7).
 *
 * Firm-scoped repository over the 3P models. Every read and write enforces the
 * authenticated firm from the trusted {@link TenantContext}; matter-access is the
 * caller's responsibility (a verified flag is passed in) and is never inferred
 * here. Returns explicit DTOs, never raw Prisma rows, storage keys, provider
 * credentials or bulk licensed content. No cross-firm relations. A System
 * Administrator gains nothing here: research routes gate on research capability
 * before calling this layer.
 */

export type ResearchQueryDto = Readonly<{ id: string; questionText: string; jurisdiction: string | null; matterId: string | null; createdAt: string }>;
export type ResearchMemoDto = Readonly<{
  id: string;
  matterId: string | null;
  researchQuestion: string;
  jurisdiction: string | null;
  reviewState: string;
  aiGenerated: boolean;
  createdById: string;
  reviewedById: string | null;
  createdAt: string;
}>;
export type ResearchRequestDto = Readonly<{ id: string; questionText: string; state: string; matterId: string | null; assigneeId: string | null; createdAt: string }>;

/**
 * Resolve the firm/user provider entitlements. Firm-wide grants have a null
 * userId; user grants match the current user. Only active grants count. A feature
 * flag never creates a row here.
 */
export async function resolveProviderEntitlements(db: PrismaClient, tenant: TenantContext): Promise<ProviderEntitlementSet> {
  const rows = await db.legalResearchProviderEntitlement.findMany({
    where: { firmId: tenant.firmId, active: true },
    select: { providerKey: true, userId: true },
  });
  const firmEntitlements = [...new Set(rows.filter((r) => r.userId === null).map((r) => r.providerKey))];
  const userEntitlements = [...new Set(rows.filter((r) => r.userId === tenant.userId).map((r) => r.providerKey))];
  return { firmEntitlements, userEntitlements };
}

export async function createResearchQuery(
  db: PrismaClient,
  tenant: TenantContext,
  input: { questionText: string; jurisdiction?: string | null; matterId?: string | null; filters?: unknown },
): Promise<ResearchQueryDto> {
  const row = await db.legalResearchQuery.create({
    data: {
      firmId: tenant.firmId,
      createdById: tenant.userId,
      questionText: input.questionText,
      jurisdiction: input.jurisdiction ?? null,
      matterId: input.matterId ?? null,
      filters: (input.filters ?? undefined) as never,
    },
    select: { id: true, questionText: true, jurisdiction: true, matterId: true, createdAt: true },
  });
  return { id: row.id, questionText: row.questionText, jurisdiction: row.jurisdiction, matterId: row.matterId, createdAt: row.createdAt.toISOString() };
}

/** Persist a research memo and its citations in one transaction, firm-scoped. */
export async function createResearchMemo(
  db: PrismaClient,
  tenant: TenantContext,
  input: {
    matterId: string | null;
    queryId?: string | null;
    researchQuestion: string;
    jurisdiction: string | null;
    bodyText: string;
    limitations: readonly string[];
    missingSources: readonly string[];
    unsupportedPoints: readonly string[];
    promptKey?: string | null;
    promptVersion?: number | null;
    provider?: string | null;
    model?: string | null;
    citations: readonly { authorityReferenceId: string; neutralCitation: string | null; citationTreatment: string; quotationProvenance: string | null }[];
  },
): Promise<ResearchMemoDto> {
  const memo = await db.$transaction(async (tx) => {
    const created = await tx.legalResearchMemo.create({
      data: {
        firmId: tenant.firmId,
        matterId: input.matterId,
        queryId: input.queryId ?? null,
        createdById: tenant.userId,
        researchQuestion: input.researchQuestion,
        jurisdiction: input.jurisdiction,
        bodyText: input.bodyText,
        limitations: input.limitations as never,
        missingSources: input.missingSources as never,
        unsupportedPoints: input.unsupportedPoints as never,
        promptKey: input.promptKey ?? null,
        promptVersion: input.promptVersion ?? null,
        provider: input.provider ?? null,
        model: input.model ?? null,
        // Always REVIEW_REQUIRED — the memo is advisory until a human approves.
        reviewState: "REVIEW_REQUIRED",
      },
      select: { id: true, matterId: true, researchQuestion: true, jurisdiction: true, reviewState: true, aiGenerated: true, createdById: true, reviewedById: true, createdAt: true },
    });
    for (const c of input.citations) {
      await tx.legalResearchMemoCitation.create({
        data: {
          firmId: tenant.firmId,
          memoId: created.id,
          authorityReferenceId: c.authorityReferenceId,
          neutralCitation: c.neutralCitation,
          citationTreatment: c.citationTreatment,
          quotationProvenance: c.quotationProvenance,
        },
      });
    }
    return created;
  });
  return {
    id: memo.id,
    matterId: memo.matterId,
    researchQuestion: memo.researchQuestion,
    jurisdiction: memo.jurisdiction,
    reviewState: memo.reviewState,
    aiGenerated: memo.aiGenerated,
    createdById: memo.createdById,
    reviewedById: memo.reviewedById,
    createdAt: memo.createdAt.toISOString(),
  };
}

/** Record a human review decision on a memo, firm-scoped and transition-guarded. */
export async function recordMemoReview(
  db: PrismaClient,
  tenant: TenantContext,
  input: { memoId: string; decision: "APPROVED" | "REJECTED"; reason: string },
): Promise<{ memoId: string; reviewState: string } | null> {
  const memo = await db.legalResearchMemo.findFirst({ where: { id: input.memoId, firmId: tenant.firmId }, select: { id: true, reviewState: true } });
  if (!memo || memo.reviewState !== "REVIEW_REQUIRED") return null;
  await db.$transaction(async (tx) => {
    await tx.legalResearchMemo.updateMany({
      where: { id: memo.id, firmId: tenant.firmId, reviewState: "REVIEW_REQUIRED" },
      data: {
        reviewState: input.decision,
        reviewedById: tenant.userId,
        approvedAt: input.decision === "APPROVED" ? new Date() : null,
        approvalReason: input.reason,
      },
    });
    await tx.legalResearchReview.create({
      data: { firmId: tenant.firmId, memoId: memo.id, reviewerId: tenant.userId, decision: input.decision, reason: input.reason },
    });
  });
  return { memoId: memo.id, reviewState: input.decision };
}

export async function listMemosAwaitingReview(db: PrismaClient, tenant: TenantContext, limit = 50): Promise<ResearchMemoDto[]> {
  const rows = await db.legalResearchMemo.findMany({
    where: { firmId: tenant.firmId, reviewState: "REVIEW_REQUIRED" },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true, matterId: true, researchQuestion: true, jurisdiction: true, reviewState: true, aiGenerated: true, createdById: true, reviewedById: true, createdAt: true },
  });
  return rows.map((r) => ({ id: r.id, matterId: r.matterId, researchQuestion: r.researchQuestion, jurisdiction: r.jurisdiction, reviewState: r.reviewState, aiGenerated: r.aiGenerated, createdById: r.createdById, reviewedById: r.reviewedById, createdAt: r.createdAt.toISOString() }));
}

export async function createResearchRequest(
  db: PrismaClient,
  tenant: TenantContext,
  input: { questionText: string; jurisdiction?: string | null; matterId?: string | null; priority?: string | null; dueDate?: Date | null },
): Promise<ResearchRequestDto> {
  const row = await db.legalResearchRequest.create({
    data: {
      firmId: tenant.firmId,
      requestedById: tenant.userId,
      questionText: input.questionText,
      jurisdiction: input.jurisdiction ?? null,
      matterId: input.matterId ?? null,
      priority: input.priority ?? null,
      dueDate: input.dueDate ?? null,
    },
    select: { id: true, questionText: true, state: true, matterId: true, assigneeId: true, createdAt: true },
  });
  return { id: row.id, questionText: row.questionText, state: row.state, matterId: row.matterId, assigneeId: row.assigneeId, createdAt: row.createdAt.toISOString() };
}

/** Append a safe audit event (no confidential content). */
export async function recordResearchAudit(
  db: PrismaClient,
  tenant: TenantContext,
  input: { action: string; entityType: string; entityId: string; metadata?: Record<string, unknown> },
): Promise<void> {
  await db.legalResearchAuditEvent.create({
    data: { firmId: tenant.firmId, actorId: tenant.userId, action: input.action, entityType: input.entityType, entityId: input.entityId, metadata: (input.metadata ?? undefined) as never },
  });
}

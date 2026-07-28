import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { evaluateAiPolicy } from "./policy-engine";
import type { AiTask } from "./contracts";

/**
 * Human-in-the-loop review of governed AI artifacts (Milestone 3C). This closes
 * the pack's "human review -> ordinary application service -> audit" step: an
 * artifact is created REVIEW_REQUIRED and stays advisory until a person approves
 * or rejects it. Approval records the reviewer and time; it does NOT itself
 * perform any legal or financial act — the model never acts, and accepted
 * proposals are carried out later by ordinary, human-triggered services.
 *
 * Everything is firm-scoped via the trusted TenantContext.
 */

export type ReviewDecision = "APPROVE" | "REJECT";

export type PendingReview = Readonly<{
  artifactId: string;
  runId: string;
  task: string;
  matterId: string | null;
  createdAt: string;
}>;

export async function listPendingReviews(
  db: PrismaClient,
  tenant: TenantContext,
  limit = 50,
): Promise<readonly PendingReview[]> {
  const rows = await db.aiArtifact.findMany({
    where: { firmId: tenant.firmId, reviewState: "REVIEW_REQUIRED" },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: {
      id: true,
      runId: true,
      task: true,
      createdAt: true,
      run: { select: { matterId: true } },
    },
  });
  return rows.map((r) => ({
    artifactId: r.id,
    runId: r.runId,
    task: r.task,
    matterId: r.run?.matterId ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export type ArtifactDetail = Readonly<{
  artifactId: string;
  runId: string;
  task: string;
  matterId: string | null;
  reviewState: string;
  allowActionProposal: boolean;
  content: unknown;
  reviewedBy: string | null;
  reviewedAt: string | null;
  citations: ReadonlyArray<{ sourceTitle: string; locator: string; excerpt?: string }>;
  provenance: {
    promptKey: string;
    promptVersion: number;
    modelKey: string;
    provider: string | null;
    model: string | null;
    risk: string;
    generatedAt: string;
  };
}>;

export async function getArtifactDetail(
  db: PrismaClient,
  tenant: TenantContext,
  artifactId: string,
): Promise<Result<ArtifactDetail, AiError>> {
  const artifact = await db.aiArtifact.findFirst({
    where: { id: artifactId, firmId: tenant.firmId },
    select: {
      id: true,
      runId: true,
      task: true,
      reviewState: true,
      content: true,
      reviewedBy: true,
      reviewedAt: true,
      citations: { select: { sourceTitle: true, locator: true, excerpt: true } },
      run: {
        select: { promptKey: true, promptVersion: true, modelKey: true, provider: true, model: true, risk: true, matterId: true, createdAt: true },
      },
    },
  });
  if (!artifact || !artifact.run) {
    return failure(aiError("NOT_FOUND", "AI artifact is not available."));
  }

  const policy = evaluateAiPolicy({ task: artifact.task as AiTask, role: tenant.role });

  return success({
    artifactId: artifact.id,
    runId: artifact.runId,
    task: artifact.task,
    matterId: artifact.run.matterId,
    reviewState: artifact.reviewState,
    allowActionProposal: policy.allowActionProposal,
    content: artifact.content,
    reviewedBy: artifact.reviewedBy,
    reviewedAt: artifact.reviewedAt ? artifact.reviewedAt.toISOString() : null,
    citations: artifact.citations.map((c) => ({ sourceTitle: c.sourceTitle, locator: c.locator, excerpt: c.excerpt ?? undefined })),
    provenance: {
      promptKey: artifact.run.promptKey,
      promptVersion: artifact.run.promptVersion,
      modelKey: artifact.run.modelKey,
      provider: artifact.run.provider,
      model: artifact.run.model,
      risk: artifact.run.risk,
      generatedAt: artifact.run.createdAt.toISOString(),
    },
  });
}

export interface ReviewDeps {
  db: PrismaClient;
  audit?: (e: {
    firmId: string;
    userId: string;
    artifactId: string;
    runId: string;
    decision: ReviewDecision;
  }) => Promise<void>;
}

export type ReviewInput = Readonly<{
  tenant: TenantContext;
  artifactId: string;
  decision: ReviewDecision;
  note?: string;
}>;

export async function reviewArtifact(
  deps: ReviewDeps,
  input: ReviewInput,
): Promise<Result<{ artifactId: string; reviewState: string }, AiError>> {
  const { tenant } = input;
  const artifact = await deps.db.aiArtifact.findFirst({
    where: { id: input.artifactId, firmId: tenant.firmId },
    select: { id: true, runId: true, reviewState: true },
  });
  if (!artifact) {
    return failure(aiError("NOT_FOUND", "AI artifact is not available."));
  }
  // Only an undecided, review-required artifact can be reviewed (idempotent-safe).
  if (artifact.reviewState !== "REVIEW_REQUIRED") {
    return failure(aiError("CONFLICT", "This AI result has already been reviewed."));
  }

  const nextState = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
  await deps.db.$transaction(async (tx) => {
    await tx.aiArtifact.updateMany({
      // Guard the transition so a concurrent review cannot double-apply.
      where: { id: artifact.id, firmId: tenant.firmId, reviewState: "REVIEW_REQUIRED" },
      data: { reviewState: nextState, reviewedBy: tenant.userId, reviewedAt: new Date() },
    });
    await tx.aiRun.updateMany({
      where: { id: artifact.runId, firmId: tenant.firmId },
      data: { reviewState: nextState },
    });
  });

  await deps.audit?.({
    firmId: tenant.firmId,
    userId: tenant.userId,
    artifactId: artifact.id,
    runId: artifact.runId,
    decision: input.decision,
  });

  return success({ artifactId: artifact.id, reviewState: nextState });
}

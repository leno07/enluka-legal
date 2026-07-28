import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { runAi, type AiRunDeps } from "./run-service";
import { retrieveContext } from "./retrieval/retrieval-service";

/**
 * Matter Copilot: a governed, multi-turn Q&A over a matter's authorised sources.
 * Each turn is a full runAi execution (task MATTER_QUESTION) with source-grounded
 * retrieved context, so every answer is source-linked, human-review-required and
 * subject to the same policy, budget, citation-scope and audit controls as any
 * other AI run. Turns are grouped by an AiSession. The model never acts.
 */
export type CopilotDeps = Readonly<{
  db: PrismaClient;
  run: AiRunDeps;
}>;

export type AskCopilotInput = Readonly<{
  tenant: TenantContext;
  matterId: string;
  question: string;
  sessionId?: string;
}>;

export type CopilotTurn = Readonly<{
  sessionId: string;
  runId: string;
  artifactId: string;
  answer: string;
  evidenceAvailable: boolean;
  citations: readonly { sourceTitle: string; locator: string }[];
  reviewState: string;
  provenance: { promptKey: string; promptVersion: number; modelKey: string; provider: string; generatedAt: string };
}>;

export async function askCopilot(
  deps: CopilotDeps,
  input: AskCopilotInput,
): Promise<Result<CopilotTurn, AiError>> {
  const { tenant } = input;

  // Confirm the matter belongs to the firm (safe 404 otherwise).
  const matter = await deps.db.matter.findFirst({
    where: { id: input.matterId, firmId: tenant.firmId },
    select: { id: true },
  });
  if (!matter) return failure(aiError("NOT_FOUND", "Matter is not available."));

  // Resolve or create the conversation session (firm + matter scoped).
  let sessionId = input.sessionId ?? null;
  if (sessionId) {
    const existing = await deps.db.aiSession.findFirst({
      where: { id: sessionId, firmId: tenant.firmId, matterId: input.matterId },
      select: { id: true },
    });
    if (!existing) return failure(aiError("NOT_FOUND", "Conversation is not available."));
  } else {
    const created = await deps.db.aiSession.create({
      data: { firmId: tenant.firmId, userId: tenant.userId, matterId: input.matterId },
      select: { id: true },
    });
    sessionId = created.id;
  }

  // Source-grounded retrieval, then the governed run.
  const context = await retrieveContext(deps.db, tenant, { matterId: input.matterId, query: input.question });
  const result = await runAi(deps.run, {
    tenant,
    task: "MATTER_QUESTION",
    promptKey: "matter_questions_v1",
    input: { matterId: input.matterId, question: input.question },
    context,
    matterId: input.matterId,
    sessionId,
  });
  if (!result.ok) return result;

  const output = result.value.output as { answer: string; evidenceAvailable: boolean };
  return success({
    sessionId,
    runId: result.value.runId,
    artifactId: result.value.artifactId,
    answer: output.answer,
    evidenceAvailable: output.evidenceAvailable,
    citations: result.value.citations.map((c) => ({ sourceTitle: c.sourceTitle, locator: c.locator })),
    reviewState: result.value.reviewState,
    provenance: result.value.provenance,
  });
}

export type CopilotHistoryTurn = Readonly<{
  runId: string;
  createdAt: string;
  status: string;
  reviewState: string;
  answer?: string;
  evidenceAvailable?: boolean;
}>;

/** Read a conversation's turns, firm-scoped. */
export async function getCopilotHistory(
  db: PrismaClient,
  tenant: TenantContext,
  sessionId: string,
): Promise<Result<{ sessionId: string; turns: CopilotHistoryTurn[] }, AiError>> {
  const session = await db.aiSession.findFirst({
    where: { id: sessionId, firmId: tenant.firmId },
    select: { id: true },
  });
  if (!session) return failure(aiError("NOT_FOUND", "Conversation is not available."));

  const runs = await db.aiRun.findMany({
    where: { sessionId, firmId: tenant.firmId },
    orderBy: { createdAt: "asc" },
    select: { id: true, createdAt: true, status: true, reviewState: true, artifact: { select: { content: true } } },
  });

  return success({
    sessionId,
    turns: runs.map((r) => {
      const content = r.artifact?.content as { answer?: string; evidenceAvailable?: boolean } | null;
      return {
        runId: r.id,
        createdAt: r.createdAt.toISOString(),
        status: r.status,
        reviewState: r.reviewState,
        answer: content?.answer,
        evidenceAvailable: content?.evidenceAvailable,
      };
    }),
  });
}

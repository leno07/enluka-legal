import type { PrismaClient } from "@prisma/client";
import type { AiStore } from "./run-service";

/**
 * Prisma-backed implementation of the governed AI store. Writes ONLY to ai_*
 * tables — never to any domain table. A run and its artifact/citations/usage are
 * written in a single transaction so telemetry stays consistent.
 */
export function createPrismaAiStore(db: PrismaClient): AiStore {
  return {
    async createRun(input) {
      const run = await db.aiRun.create({
        data: {
          firmId: input.firmId,
          userId: input.userId,
          sessionId: input.sessionId ?? null,
          matterId: input.matterId ?? null,
          task: input.task,
          risk: input.risk,
          status: "RUNNING",
          reviewState: input.reviewState,
          promptKey: input.promptKey,
          promptVersion: input.promptVersion,
          modelKey: input.modelKey,
        },
        select: { id: true },
      });
      return { id: run.id };
    },

    async completeRun(input) {
      const artifactId = await db.$transaction(async (tx) => {
        const artifact = await tx.aiArtifact.create({
          data: {
            firmId: input.firmId,
            runId: input.runId,
            task: input.task,
            reviewState: input.reviewState,
            content: input.content as object,
          },
          select: { id: true },
        });

        if (input.citations.length > 0) {
          await tx.aiCitation.createMany({
            data: input.citations.map((c) => ({
              firmId: input.firmId,
              runId: input.runId,
              artifactId: artifact.id,
              documentId: c.documentId,
              documentVersionId: c.documentVersionId,
              sourceTitle: c.sourceTitle,
              locator: c.locator,
              excerpt: c.excerpt ?? null,
            })),
          });
        }

        await tx.aiUsage.create({
          data: {
            firmId: input.firmId,
            runId: input.runId,
            task: input.task,
            provider: input.provider,
            model: input.model,
            inputTokens: input.inputTokens,
            outputTokens: input.outputTokens,
            latencyMs: input.latencyMs,
          },
        });

        await tx.aiRun.update({
          where: { id: input.runId },
          data: {
            status: "SUCCEEDED",
            provider: input.provider,
            model: input.model,
            inputTokens: input.inputTokens,
            outputTokens: input.outputTokens,
            latencyMs: input.latencyMs,
            completedAt: new Date(),
          },
        });

        return artifact.id;
      });
      return { artifactId };
    },

    async failRun(input) {
      await db.aiRun.update({
        where: { id: input.runId },
        data: { status: "FAILED", errorCategory: input.category.slice(0, 60), completedAt: new Date() },
      });
    },

    async recordIncident(input) {
      await db.aiIncident.create({
        data: {
          firmId: input.firmId,
          runId: input.runId ?? null,
          type: input.type,
          severity: input.severity,
          detail: input.detail.slice(0, 500),
        },
      });
    },
  };
}

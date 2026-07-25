import { Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { pdfLibBundleBuilder } from "@/lib/bundle-pdf";
import { uploadToS3, downloadFromS3 } from "@/lib/storage";
import {
  processBundleGeneration,
  parseBundleJobPayload,
} from "@/lib/bundle-service";

/**
 * Bundle generation worker (Milestone 1C, Part F/G).
 *
 * Consumes outbox-derived `bundle.generation.requested` jobs. All heavy work is
 * delegated to `processBundleGeneration`, which is idempotent, firm-scoped and
 * produces a deterministic artefact. Logging is structured and contains NO
 * document content, tokens, credentials or confidential text.
 */
export async function processGenerateBundle(job: Job) {
  const startedAt = new Date();
  const base = {
    component: "bundle-worker",
    queue: job.queueName,
    jobName: job.name,
    jobId: job.id,
    attempt: job.attemptsMade + 1,
    startedAt: startedAt.toISOString(),
  };

  const payload = parseBundleJobPayload(job.data);
  if (!payload) {
    console.error(JSON.stringify({ ...base, level: "error", msg: "invalid_payload" }));
    throw new Error("invalid bundle job payload");
  }

  const context = { ...base, eventId: payload.eventId, firmId: payload.firmId };

  try {
    const outcome = await processBundleGeneration(
      {
        db: prisma,
        storage: { downloadFromS3, uploadToS3 },
        pdf: pdfLibBundleBuilder,
        logger: (entry) => console.log(JSON.stringify({ ...context, level: "info", ...entry })),
      },
      payload,
    );

    const completedAt = new Date();
    console.log(
      JSON.stringify({
        ...context,
        level: "info",
        msg: "completed",
        outcome: outcome.status,
        completedAt: completedAt.toISOString(),
        durationMs: completedAt.getTime() - startedAt.getTime(),
      }),
    );
    return outcome;
  } catch (err) {
    const completedAt = new Date();
    console.error(
      JSON.stringify({
        ...context,
        level: "error",
        msg: "failed",
        failureCategory: err instanceof Error ? err.name : "unknown",
        completedAt: completedAt.toISOString(),
        durationMs: completedAt.getTime() - startedAt.getTime(),
      }),
    );
    throw err; // BullMQ retries with the bounded, exponential backoff policy.
  }
}

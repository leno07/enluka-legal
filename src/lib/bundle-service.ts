import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "./tenant-context";
import { recordOutboxEvent } from "./outbox";
import { runOnce } from "./idempotency";
import { OUTBOX_EVENTS } from "./events";

/**
 * Bundle generation service (Milestone 1C, Part F) — the first async vertical
 * slice. `requestBundleGeneration` runs in the API request and transactionally
 * (status + outbox) hands off; `processBundleGeneration` runs in the worker and
 * is idempotent, firm-scoped and produces a deterministic artefact.
 */

export const BUNDLE_CONSUMER = "bundle-generation";

export function bundleStorageKey(
  firmId: string,
  matterId: string,
  bundleId: string,
): string {
  // Deterministic: a retry overwrites the same object, never duplicating artefacts.
  return `${firmId}/${matterId}/bundles/${bundleId}.pdf`;
}

// ---- Request side (API) ---------------------------------------------------

export interface RequestBundleResult {
  bundleId: string;
  status: "GENERATING";
  outboxEventId: string;
}

/**
 * Transactionally mark the bundle GENERATING and record
 * `bundle.generation.requested`. The caller must have already authenticated,
 * built the TenantContext, applied RBAC and confirmed the bundle is eligible.
 * Returns null if no firm-owned bundle row matched (nothing is left stuck).
 */
export async function requestBundleGeneration(
  db: PrismaClient,
  ctx: TenantContext,
  input: { matterId: string; bundleId: string },
): Promise<RequestBundleResult | null> {
  return db.$transaction(async (tx) => {
    const updated = await tx.bundle.updateMany({
      where: { id: input.bundleId, matter: { firmId: ctx.firmId } },
      data: { status: "GENERATING", errorMessage: null },
    });
    if (updated.count !== 1) {
      return null; // not firm-owned / vanished — transaction commits no changes
    }
    const event = await recordOutboxEvent(tx, {
      firmId: ctx.firmId,
      aggregateType: "Bundle",
      aggregateId: input.bundleId,
      eventType: OUTBOX_EVENTS.BUNDLE_GENERATION_REQUESTED,
      payload: {
        bundleId: input.bundleId,
        matterId: input.matterId,
        firmId: ctx.firmId,
        requestedByUserId: ctx.userId,
      },
    });
    return {
      bundleId: input.bundleId,
      status: "GENERATING" as const,
      outboxEventId: event.id,
    };
  });
}

// ---- Worker side ----------------------------------------------------------

export interface BundleStorage {
  downloadFromS3(bucket: string, key: string): Promise<Buffer>;
  uploadToS3(
    bucket: string,
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<void>;
}

export interface BundleSourceDocument {
  buffer: Buffer;
  fileName: string;
}

export interface BundlePdfBuilder {
  build(
    documents: BundleSourceDocument[],
  ): Promise<{ pdf: Buffer; totalPages: number }>;
}

export interface BundleJobPayload {
  eventId: string;
  firmId: string;
  aggregateId: string; // bundleId
}

export interface ProcessBundleDeps {
  db: PrismaClient;
  storage: BundleStorage;
  pdf: BundlePdfBuilder;
  bundlesBucket?: string;
  logger?: (entry: Record<string, unknown>) => void;
  now?: () => Date;
}

export type ProcessBundleOutcome =
  | { status: "generated"; storageKey: string; totalPages: number }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

/** Parse and validate the queue payload without trusting arbitrary shapes. */
export function parseBundleJobPayload(data: unknown): BundleJobPayload | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const eventId = d.eventId;
  const firmId = d.firmId;
  const aggregateId = d.aggregateId;
  if (
    typeof eventId !== "string" ||
    typeof firmId !== "string" ||
    typeof aggregateId !== "string" ||
    !eventId ||
    !firmId ||
    !aggregateId
  ) {
    return null;
  }
  return { eventId, firmId, aggregateId };
}

export async function processBundleGeneration(
  deps: ProcessBundleDeps,
  payload: BundleJobPayload,
): Promise<ProcessBundleOutcome> {
  const { db, storage, pdf } = deps;
  const bucket = deps.bundlesBucket ?? process.env.S3_BUCKET_BUNDLES ?? "bundles";
  const now = deps.now ?? (() => new Date());
  const log = deps.logger ?? (() => {});
  const bundleId = payload.aggregateId;
  const firmId = payload.firmId;

  // Idempotency fast path.
  const alreadyProcessed = await db.processedEvent.findUnique({
    where: { consumer_eventId: { consumer: BUNDLE_CONSUMER, eventId: payload.eventId } },
  });
  if (alreadyProcessed) {
    return { status: "skipped", reason: "already-processed" };
  }

  // Reload under the trusted firmId — a wrong/cross-firm firmId matches nothing.
  const bundle = await db.bundle.findFirst({
    where: { id: bundleId, matter: { firmId } },
    include: {
      documents: {
        orderBy: { position: "asc" },
        include: { document: true },
      },
    },
  });

  if (!bundle) {
    // Not accessible for this firm (or deleted). Nothing to generate; do not throw.
    return { status: "skipped", reason: "bundle-not-found" };
  }
  if (bundle.status === "READY") {
    return { status: "skipped", reason: "already-ready" };
  }
  if (bundle.documents.length === 0) {
    await markFailed(deps, { bundleId, firmId, reason: "no-documents" });
    return { status: "failed", reason: "no-documents" };
  }

  const key = bundleStorageKey(firmId, bundle.matterId, bundleId);

  try {
    // Fetch source documents and build the artefact (outside any DB transaction).
    const sources: BundleSourceDocument[] = [];
    for (const bd of bundle.documents) {
      const buffer = await storage.downloadFromS3(
        bd.document.bucket,
        bd.document.storageKey,
      );
      sources.push({ buffer, fileName: bd.document.fileName });
    }
    const { pdf: artefact, totalPages } = await pdf.build(sources);

    // Deterministic key => retries overwrite, never duplicate.
    await storage.uploadToS3(bucket, key, artefact, "application/pdf");

    // Atomic finalize: processed marker + status + generated event share a tx.
    const outcome = await runOnce({
      db,
      consumer: BUNDLE_CONSUMER,
      eventId: payload.eventId,
      work: async (tx) => {
        await tx.bundle.updateMany({
          where: { id: bundleId, matter: { firmId } },
          data: {
            status: "READY",
            storageKey: key,
            totalPages,
            generatedAt: now(),
            errorMessage: null,
          },
        });
        await recordOutboxEvent(tx, {
          firmId,
          aggregateType: "Bundle",
          aggregateId: bundleId,
          eventType: OUTBOX_EVENTS.BUNDLE_GENERATED,
          payload: { bundleId, storageKey: key, totalPages },
        });
      },
    });

    if (!outcome.processed) {
      return { status: "skipped", reason: "concurrent-processing" };
    }

    log({ msg: "bundle.generated", bundleId, firmId, totalPages });
    return { status: "generated", storageKey: key, totalPages };
  } catch (err) {
    const reason = failureReason(err);
    await markFailed(deps, { bundleId, firmId, reason });
    // Rethrow so BullMQ retries with backoff (bounded attempts configured on the worker).
    throw err instanceof Error ? err : new Error(reason);
  }
}

/** Set FAILED status + a non-sensitive reason, and record a failed event (best effort). */
async function markFailed(
  deps: ProcessBundleDeps,
  args: { bundleId: string; firmId: string; reason: string },
): Promise<void> {
  const { db } = deps;
  try {
    await db.bundle.updateMany({
      where: { id: args.bundleId, matter: { firmId: args.firmId } },
      data: { status: "FAILED", errorMessage: args.reason },
    });
    await db.$transaction(async (tx) => {
      await recordOutboxEvent(tx, {
        firmId: args.firmId,
        aggregateType: "Bundle",
        aggregateId: args.bundleId,
        eventType: OUTBOX_EVENTS.BUNDLE_GENERATION_FAILED,
        payload: { bundleId: args.bundleId, reason: args.reason },
      });
    });
  } catch {
    // Never let failure-recording mask the original error.
  }
}

/** A short, non-confidential failure category — never document content. */
function failureReason(err: unknown): string {
  if (err instanceof Error) return `${err.name}`;
  return "unknown-error";
}

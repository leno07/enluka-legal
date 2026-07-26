import type { PrismaClient } from "@prisma/client";
import { queueForEvent, publishableEventTypes } from "./events";

/**
 * Outbox dispatcher (Milestone 1C, Part D).
 *
 * Polls unpublished, queue-publishable outbox events and enqueues each onto its
 * BullMQ queue, marking `publishedAt` only after a successful enqueue. On failure
 * it increments `attempts` and leaves the event unpublished so the next run
 * retries it — the loop is safe to run repeatedly and never loses events.
 *
 * Only event types present in `EVENT_QUEUE_MAP` are considered; terminal
 * record-only events are ignored by design.
 */

/** Job options passed on enqueue (a subset of BullMQ JobsOptions). */
export interface DispatchJobOptions {
  jobId?: string;
  attempts?: number;
  backoff?: { type: "exponential" | "fixed"; delay: number };
  removeOnComplete?: number | boolean;
  removeOnFail?: number | boolean;
}

/** Minimal BullMQ queue surface (a real `Queue` satisfies it). */
export interface DispatchQueue {
  add(
    name: string,
    data: unknown,
    opts?: DispatchJobOptions,
  ): Promise<unknown>;
}

/** Bounded retries, exponential backoff, and inspectable retention. */
export const DEFAULT_JOB_OPTIONS: Omit<DispatchJobOptions, "jobId"> = {
  attempts: 5,
  backoff: { type: "exponential", delay: 5000 },
  removeOnComplete: 1000,
  removeOnFail: 5000,
};

export interface DispatcherLogEntry {
  level: "info" | "warn" | "error";
  msg: string;
  eventId?: string;
  eventType?: string;
  queue?: string;
  attempts?: number;
  error?: string;
}

export interface DispatcherDeps {
  db: Pick<PrismaClient, "outboxEvent">;
  /** Resolve a BullMQ queue by name; return null when Redis is unavailable. */
  resolveQueue: (queueName: string) => DispatchQueue | null;
  batchSize?: number;
  logger?: (entry: DispatcherLogEntry) => void;
  now?: () => Date;
}

export interface DispatchResult {
  published: number;
  failed: number;
}

const DEFAULT_BATCH = 50;

function defaultLogger(entry: DispatcherLogEntry): void {
  // Structured single-line JSON; no confidential content is included.
  console.log(JSON.stringify({ component: "outbox-dispatcher", ...entry }));
}

function safeError(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return "unknown error";
}

export async function dispatchOutboxBatch(
  deps: DispatcherDeps,
): Promise<DispatchResult> {
  const batchSize = deps.batchSize ?? DEFAULT_BATCH;
  const log = deps.logger ?? defaultLogger;
  const now = deps.now ?? (() => new Date());

  const events = await deps.db.outboxEvent.findMany({
    where: { publishedAt: null, eventType: { in: publishableEventTypes() } },
    orderBy: { occurredAt: "asc" },
    take: batchSize,
  });

  let published = 0;
  let failed = 0;

  for (const evt of events) {
    const queueName = queueForEvent(evt.eventType);
    if (!queueName) continue; // defensive; filtered by the query already

    const queue = deps.resolveQueue(queueName);
    if (!queue) {
      failed++;
      await deps.db.outboxEvent.update({
        where: { id: evt.id },
        data: { attempts: { increment: 1 } },
      });
      log({
        level: "warn",
        msg: "queue_unavailable",
        eventId: evt.id,
        eventType: evt.eventType,
        queue: queueName,
      });
      continue;
    }

    try {
      // Minimal, non-sensitive payload passed to the queue. `jobId` = outbox id
      // gives BullMQ-level dedupe in addition to processed_events idempotency.
      await queue.add(
        evt.eventType,
        {
          eventId: evt.id,
          firmId: evt.firmId,
          aggregateType: evt.aggregateType,
          aggregateId: evt.aggregateId,
          eventType: evt.eventType,
          payload: evt.payload,
        },
        { jobId: evt.id, ...DEFAULT_JOB_OPTIONS },
      );
      await deps.db.outboxEvent.update({
        where: { id: evt.id },
        data: { publishedAt: now(), attempts: { increment: 1 } },
      });
      published++;
      log({
        level: "info",
        msg: "published",
        eventId: evt.id,
        eventType: evt.eventType,
        queue: queueName,
      });
    } catch (err) {
      failed++;
      await deps.db.outboxEvent.update({
        where: { id: evt.id },
        data: { attempts: { increment: 1 } },
      });
      log({
        level: "error",
        msg: "publish_failed",
        eventId: evt.id,
        eventType: evt.eventType,
        queue: queueName,
        error: safeError(err),
      });
    }
  }

  return { published, failed };
}

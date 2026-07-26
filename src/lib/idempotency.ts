import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Idempotent event processing (Milestone 1C, Part E) backed by `processed_events`
 * (composite PK `consumer + event_id`).
 *
 * Design: marker-first inside a transaction. We reserve the `(consumer, eventId)`
 * row, then run the material work in the SAME transaction. If the work throws,
 * the transaction rolls back and no marker persists (a failure is retryable). If
 * a concurrent duplicate reserves first, our insert hits a unique-constraint
 * violation (P2002) which we treat as "already processed" (skipped). Business
 * idempotency therefore does NOT rely on BullMQ job ids.
 */

/** Minimal client surface: enough for the pre-check and the transaction. */
export type IdempotencyDb = Pick<PrismaClient, "processedEvent" | "$transaction">;

export interface RunOnceArgs<T> {
  db: IdempotencyDb;
  /** Stable consumer name, e.g. "bundle-generation". */
  consumer: string;
  /** Stable business event id (the outbox event id), not the BullMQ job id. */
  eventId: string;
  /** Material work, run in the same transaction as the processed marker. */
  work: (tx: Prisma.TransactionClient) => Promise<T>;
}

export interface RunOnceResult<T> {
  processed: boolean;
  result?: T;
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "P2002"
  );
}

export async function runOnce<T>(
  args: RunOnceArgs<T>,
): Promise<RunOnceResult<T>> {
  const { db, consumer, eventId, work } = args;

  // Fast path: already processed by this consumer.
  const existing = await db.processedEvent.findUnique({
    where: { consumer_eventId: { consumer, eventId } },
  });
  if (existing) return { processed: false };

  try {
    return await db.$transaction(async (tx) => {
      // Reserve the marker first so concurrent duplicates collide here.
      await tx.processedEvent.create({ data: { consumer, eventId } });
      const result = await work(tx);
      return { processed: true, result };
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      // A concurrent runner won the reservation — safe to skip.
      return { processed: false };
    }
    throw err;
  }
}

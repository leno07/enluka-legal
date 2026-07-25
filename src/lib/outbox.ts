import type { Prisma } from "@prisma/client";
import {
  isKnownEventType,
  GLOBAL_EVENT_TYPES,
  type OutboxEventType,
} from "./events";

/**
 * Transactional outbox writer (Milestone 1C, Part C).
 *
 * `recordOutboxEvent` writes an event row using an EXISTING Prisma transaction,
 * so the domain change and its event commit atomically. Nothing is published to
 * BullMQ here — the dispatcher does that later, after commit.
 */
export interface OutboxInput {
  /** Required for tenant-owned events; null only for genuinely global events. */
  firmId?: string | null;
  aggregateType: string;
  aggregateId: string;
  eventType: OutboxEventType;
  /** Must be JSON-serialisable and must NOT contain secrets or document bodies. */
  payload: Record<string, unknown>;
}

export class OutboxValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutboxValidationError";
  }
}

/** The minimal transaction surface `recordOutboxEvent` needs (real tx satisfies it). */
export type OutboxTx = Pick<Prisma.TransactionClient, "outboxEvent">;

function assertJsonSerialisable(payload: Record<string, unknown>): void {
  let serialised: string | undefined;
  try {
    serialised = JSON.stringify(payload);
  } catch {
    throw new OutboxValidationError("payload is not JSON-serialisable");
  }
  if (typeof serialised !== "string") {
    throw new OutboxValidationError("payload is not JSON-serialisable");
  }
}

/**
 * Record an outbox event inside the caller's transaction. Validates required
 * fields, enforces `firmId` for tenant-owned events, and keeps payloads JSON.
 */
export async function recordOutboxEvent(
  tx: OutboxTx,
  input: OutboxInput,
): Promise<{ id: string }> {
  if (!input.aggregateType?.trim()) {
    throw new OutboxValidationError("aggregateType is required");
  }
  if (!input.aggregateId?.trim()) {
    throw new OutboxValidationError("aggregateId is required");
  }
  if (!isKnownEventType(input.eventType)) {
    throw new OutboxValidationError(`unknown eventType: ${String(input.eventType)}`);
  }

  const firmId = input.firmId ?? null;
  if (!GLOBAL_EVENT_TYPES.has(input.eventType) && !firmId) {
    throw new OutboxValidationError(
      `eventType ${input.eventType} is tenant-owned and requires a firmId`,
    );
  }

  assertJsonSerialisable(input.payload);

  const created = await tx.outboxEvent.create({
    data: {
      firmId,
      aggregateType: input.aggregateType,
      aggregateId: input.aggregateId,
      eventType: input.eventType,
      payload: input.payload as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  return created;
}

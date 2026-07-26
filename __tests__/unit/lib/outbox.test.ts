import { describe, it, expect } from "vitest";
import {
  recordOutboxEvent,
  OutboxValidationError,
  type OutboxTx,
} from "@/lib/outbox";
import { OUTBOX_EVENTS } from "@/lib/events";

/* eslint-disable @typescript-eslint/no-explicit-any */

function makeTx() {
  const created: any[] = [];
  const tx = {
    outboxEvent: {
      create: (args: any) => {
        created.push(args.data);
        return Promise.resolve({ id: `evt-${created.length}` });
      },
    },
  } as unknown as OutboxTx;
  return { tx, created };
}

const base = {
  firmId: "firm-a",
  aggregateType: "Bundle",
  aggregateId: "bundle-1",
  eventType: OUTBOX_EVENTS.BUNDLE_GENERATION_REQUESTED,
  payload: { bundleId: "bundle-1" },
};

describe("recordOutboxEvent", () => {
  it("creates a valid event with firmId, type and payload", async () => {
    const { tx, created } = makeTx();
    const res = await recordOutboxEvent(tx, base);
    expect(res.id).toBe("evt-1");
    expect(created[0]).toMatchObject({
      firmId: "firm-a",
      aggregateType: "Bundle",
      aggregateId: "bundle-1",
      eventType: "bundle.generation.requested",
      payload: { bundleId: "bundle-1" },
    });
  });

  it("rejects a missing aggregateType / aggregateId", async () => {
    const { tx } = makeTx();
    await expect(recordOutboxEvent(tx, { ...base, aggregateType: "" })).rejects.toBeInstanceOf(OutboxValidationError);
    await expect(recordOutboxEvent(tx, { ...base, aggregateId: "  " })).rejects.toBeInstanceOf(OutboxValidationError);
  });

  it("rejects an unknown event type", async () => {
    const { tx } = makeTx();
    await expect(
      recordOutboxEvent(tx, { ...base, eventType: "bundle.exploded" as any }),
    ).rejects.toBeInstanceOf(OutboxValidationError);
  });

  it("requires a firmId for a tenant-owned event", async () => {
    const { tx } = makeTx();
    await expect(
      recordOutboxEvent(tx, { ...base, firmId: null }),
    ).rejects.toBeInstanceOf(OutboxValidationError);
    await expect(
      recordOutboxEvent(tx, { ...base, firmId: undefined }),
    ).rejects.toBeInstanceOf(OutboxValidationError);
  });

  it("rejects a non-JSON-serialisable payload", async () => {
    const { tx } = makeTx();
    const circular: any = {};
    circular.self = circular; // JSON.stringify throws on a cycle
    await expect(
      recordOutboxEvent(tx, { ...base, payload: circular }),
    ).rejects.toBeInstanceOf(OutboxValidationError);
  });
});

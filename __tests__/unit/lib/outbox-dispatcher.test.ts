import { describe, it, expect } from "vitest";
import {
  dispatchOutboxBatch,
  DEFAULT_JOB_OPTIONS,
  type DispatcherDeps,
  type DispatchQueue,
} from "@/lib/outbox-dispatcher";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Row {
  id: string;
  firmId: string | null;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  occurredAt: number;
  publishedAt: Date | null;
  attempts: number;
}

function makeDb(store: Row[]) {
  const db = {
    outboxEvent: {
      findMany: (args: any) => {
        let rows = store.filter((e) => e.publishedAt === null);
        const inList: string[] | undefined = args?.where?.eventType?.in;
        if (inList) rows = rows.filter((e) => inList.includes(e.eventType));
        rows = rows
          .slice()
          .sort((a, b) => a.occurredAt - b.occurredAt)
          .slice(0, args?.take ?? 50);
        return Promise.resolve(rows);
      },
      update: (args: any) => {
        const row = store.find((e) => e.id === args.where.id)!;
        if (args.data.publishedAt) row.publishedAt = args.data.publishedAt;
        if (args.data.attempts?.increment) row.attempts += args.data.attempts.increment;
        return Promise.resolve(row);
      },
    },
  } as unknown as DispatcherDeps["db"];
  return db;
}

const row = (over: Partial<Row>): Row => ({
  id: "e1",
  firmId: "firm-a",
  aggregateType: "Bundle",
  aggregateId: "b1",
  eventType: "bundle.generation.requested",
  payload: { bundleId: "b1" },
  occurredAt: 1,
  publishedAt: null,
  attempts: 0,
  ...over,
});

function makeQueue() {
  const calls: Array<{ name: string; data: any; opts: any }> = [];
  const queue: DispatchQueue = {
    add: (name, data, opts) => {
      calls.push({ name, data, opts });
      return Promise.resolve({ id: opts?.jobId });
    },
  };
  return { queue, calls };
}

const fixedNow = () => new Date("2026-07-25T12:00:00.000Z");

describe("dispatchOutboxBatch", () => {
  it("publishes an unpublished, publishable event and marks publishedAt", async () => {
    const store = [row({})];
    const { queue, calls } = makeQueue();
    const res = await dispatchOutboxBatch({
      db: makeDb(store),
      resolveQueue: () => queue,
      now: fixedNow,
    });
    expect(res).toEqual({ published: 1, failed: 0 });
    expect(store[0].publishedAt).toEqual(fixedNow());
    expect(store[0].attempts).toBe(1);
    expect(calls[0].opts).toMatchObject({ jobId: "e1", attempts: 5 });
    expect(calls[0].opts.backoff).toMatchObject({ type: "exponential" });
  });

  it("does not publish unrelated (non-queue) event types", async () => {
    const store = [
      row({ id: "e1", eventType: "bundle.generated" }),
      row({ id: "e2", eventType: "bundle.generation.failed" }),
    ];
    const { queue, calls } = makeQueue();
    const res = await dispatchOutboxBatch({ db: makeDb(store), resolveQueue: () => queue });
    expect(calls.length).toBe(0);
    expect(res.published).toBe(0);
    // Terminal events remain unpublished (an audit/extension trail).
    expect(store.every((e) => e.publishedAt === null)).toBe(true);
  });

  it("increments attempts and leaves the event unpublished on enqueue failure", async () => {
    const store = [row({})];
    const failingQueue: DispatchQueue = {
      add: () => Promise.reject(new Error("redis down")),
    };
    const res = await dispatchOutboxBatch({
      db: makeDb(store),
      resolveQueue: () => failingQueue,
      logger: () => {},
    });
    expect(res).toEqual({ published: 0, failed: 1 });
    expect(store[0].publishedAt).toBeNull();
    expect(store[0].attempts).toBe(1);
  });

  it("treats an unavailable queue (null) as a bounded failure", async () => {
    const store = [row({})];
    const res = await dispatchOutboxBatch({
      db: makeDb(store),
      resolveQueue: () => null,
      logger: () => {},
    });
    expect(res.failed).toBe(1);
    expect(store[0].publishedAt).toBeNull();
    expect(store[0].attempts).toBe(1);
  });

  it("does not re-fetch already-published events", async () => {
    const store = [row({ publishedAt: new Date() })];
    const { queue, calls } = makeQueue();
    const res = await dispatchOutboxBatch({ db: makeDb(store), resolveQueue: () => queue });
    expect(calls.length).toBe(0);
    expect(res.published).toBe(0);
  });

  it("exposes a bounded retry / backoff default", () => {
    expect(DEFAULT_JOB_OPTIONS.attempts).toBe(5);
    expect(DEFAULT_JOB_OPTIONS.backoff).toEqual({ type: "exponential", delay: 5000 });
  });
});

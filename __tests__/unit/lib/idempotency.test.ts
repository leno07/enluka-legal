import { describe, it, expect } from "vitest";
import { runOnce, type IdempotencyDb } from "@/lib/idempotency";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * In-memory ProcessedEvent store with transactional rollback and a real
 * composite-PK uniqueness constraint (P2002 on duplicate reserve).
 */
function makeDb() {
  const markers = new Set<string>();
  const key = (consumer: string, eventId: string) => `${consumer}::${eventId}`;

  const db = {
    processedEvent: {
      findUnique: (args: any) => {
        const { consumer, eventId } = args.where.consumer_eventId;
        return Promise.resolve(
          markers.has(key(consumer, eventId)) ? { consumer, eventId } : null,
        );
      },
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const snapshot = new Set(markers);
      const tx = {
        processedEvent: {
          create: (args: any) => {
            const { consumer, eventId } = args.data;
            const k = key(consumer, eventId);
            if (markers.has(k)) {
              const err: any = new Error("Unique constraint failed");
              err.code = "P2002";
              throw err;
            }
            markers.add(k);
            return Promise.resolve({});
          },
        },
      };
      try {
        return await fn(tx);
      } catch (err) {
        // Roll back on failure.
        markers.clear();
        for (const m of snapshot) markers.add(m);
        throw err;
      }
    },
  } as unknown as IdempotencyDb;

  return { db, markers };
}

describe("runOnce", () => {
  it("processes the first delivery and records the marker", async () => {
    const { db, markers } = makeDb();
    let ran = 0;
    const res = await runOnce({
      db,
      consumer: "bundle-generation",
      eventId: "e1",
      work: async () => {
        ran++;
        return "done";
      },
    });
    expect(res.processed).toBe(true);
    expect(res.result).toBe("done");
    expect(ran).toBe(1);
    expect(markers.has("bundle-generation::e1")).toBe(true);
  });

  it("skips a duplicate delivery without repeating the work", async () => {
    const { db, markers } = makeDb();
    markers.add("bundle-generation::e1");
    let ran = 0;
    const res = await runOnce({
      db,
      consumer: "bundle-generation",
      eventId: "e1",
      work: async () => {
        ran++;
        return "x";
      },
    });
    expect(res.processed).toBe(false);
    expect(ran).toBe(0);
  });

  it("does not mark processed when the work fails", async () => {
    const { db, markers } = makeDb();
    await expect(
      runOnce({
        db,
        consumer: "bundle-generation",
        eventId: "e1",
        work: async () => {
          throw new Error("boom");
        },
      }),
    ).rejects.toThrow("boom");
    expect(markers.has("bundle-generation::e1")).toBe(false);
  });

  it("lets different consumers process the same event", async () => {
    const { db } = makeDb();
    const a = await runOnce({ db, consumer: "consumer-a", eventId: "e1", work: async () => 1 });
    const b = await runOnce({ db, consumer: "consumer-b", eventId: "e1", work: async () => 2 });
    expect(a.processed).toBe(true);
    expect(b.processed).toBe(true);
  });

  it("is safe under concurrent duplicate delivery (exactly one processes)", async () => {
    const { db } = makeDb();
    const work = async () => {
      await Promise.resolve();
      return "ok";
    };
    const [r1, r2] = await Promise.all([
      runOnce({ db, consumer: "bundle-generation", eventId: "e1", work }),
      runOnce({ db, consumer: "bundle-generation", eventId: "e1", work }),
    ]);
    const processedCount = [r1, r2].filter((r) => r.processed).length;
    expect(processedCount).toBe(1);
  });
});

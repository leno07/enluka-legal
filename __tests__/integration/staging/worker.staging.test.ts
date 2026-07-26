import { describe, it, expect } from "vitest";
import { stagingReady, stagingSkipReason } from "./_staging-guard";

/**
 * Staging worker + outbox reachability (Milestone 2D, Part I). Runs ONLY in a
 * confirmed staging environment with a real Postgres + Redis. Verifies the outbox
 * table is reachable and the queue connection is configured. Bundle end-to-end
 * assertions are documented in the migration/rehearsal reports; this suite proves
 * the plumbing is present without generating production load.
 */
const ready = stagingReady && !!process.env.DATABASE_URL && !!process.env.REDIS_URL;
const reason = ready ? "READY" : stagingSkipReason || "DATABASE_URL/REDIS_URL not configured";

describe.skipIf(!ready)(`staging worker + outbox [${reason}]`, () => {
  it("can read the outbox table (worker path)", async () => {
    const { prisma } = await import("@/lib/prisma");
    // A bounded read — proves the worker's DB path and outbox table are present.
    const count = await prisma.outboxEvent.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it("has a queue connection configured", async () => {
    const { getBundleQueue } = await import("@/lib/queue");
    const queue = getBundleQueue();
    expect(queue).not.toBeNull();
    if (queue) await queue.close();
  });
});

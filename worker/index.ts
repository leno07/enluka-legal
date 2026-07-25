import "dotenv/config";
import { Worker } from "bullmq";
import { prisma } from "@/lib/prisma";
import {
  dispatchOutboxBatch,
  type DispatchQueue,
} from "@/lib/outbox-dispatcher";
import { getBundleQueue } from "@/lib/queue";

const redisUrl = new URL(process.env.REDIS_URL || "redis://localhost:6379");
const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password || undefined,
  maxRetriesPerRequest: null as null,
};

// Parse order worker
new Worker(
  "parse-order",
  async (job) => {
    const { processParseOrder } = await import("./processors/parse-order");
    return processParseOrder(job);
  },
  { connection, concurrency: 2 }
);

// Notification worker
new Worker(
  "notifications",
  async (job) => {
    const { processSendNotification } = await import(
      "./processors/send-notification"
    );
    return processSendNotification(job);
  },
  { connection, concurrency: 5 }
);

// Bundle generation worker
new Worker(
  "bundle-generation",
  async (job) => {
    const { processGenerateBundle } = await import(
      "./processors/generate-bundle"
    );
    return processGenerateBundle(job);
  },
  { connection, concurrency: 1 }
);

// Deadline checker worker
new Worker(
  "deadline-check",
  async (job) => {
    const { processCheckDeadlines } = await import(
      "./processors/check-deadlines"
    );
    return processCheckDeadlines(job);
  },
  { connection, concurrency: 1 }
);

// Outbox dispatcher polling loop (Milestone 1C). Hosted inside the existing
// worker process — no separate scheduler service, no microservice. It queries
// unpublished, queue-publishable outbox events and enqueues them to BullMQ.
const bundleQueue = getBundleQueue();
const dispatchQueues: Record<string, DispatchQueue | null> = {
  "bundle-generation": (bundleQueue as unknown as DispatchQueue) ?? null,
};

const DISPATCH_INTERVAL_MS = Number(
  process.env.OUTBOX_DISPATCH_INTERVAL_MS || 2000
);

async function runDispatcher() {
  try {
    await dispatchOutboxBatch({
      db: prisma,
      resolveQueue: (name) => dispatchQueues[name] ?? null,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        component: "outbox-dispatcher",
        level: "error",
        msg: "dispatch_loop_error",
        error: err instanceof Error ? err.message : "unknown",
      })
    );
  }
}

setInterval(runDispatcher, DISPATCH_INTERVAL_MS);

console.log("LexSuite workers started successfully");
console.log(
  "Listening on queues: parse-order, notifications, bundle-generation, deadline-check"
);
console.log(
  `Outbox dispatcher polling every ${DISPATCH_INTERVAL_MS}ms`
);

import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { purgeExpiredArtifacts, purgeMatterAiData, purgeDocumentVersionIndex } from "@/lib/ai/retention-service";
import { retentionDaysForTask } from "@/lib/ai/policy-engine";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "u", role: "SOLICITOR" };
const DAY = 24 * 60 * 60 * 1000;

describe("retentionDaysForTask", () => {
  it("returns the policy retention for known tasks and 0 for unknown", () => {
    expect(retentionDaysForTask("MATTER_QUESTION")).toBe(30);
    expect(retentionDaysForTask("DEADLINE_CANDIDATE")).toBe(365);
    expect(retentionDaysForTask("NOT_A_TASK" as any)).toBe(0);
  });
});

describe("purgeExpiredArtifacts", () => {
  it("deletes artifacts older than each task's retention and keeps telemetry", async () => {
    const deletes: { task: string; cutoff: number }[] = [];
    const runDeletes: number[] = [];
    const db = {
      aiArtifact: {
        deleteMany: async ({ where }: any) => {
          deletes.push({ task: where.task, cutoff: where.createdAt.lt.getTime() });
          // Pretend one MATTER_QUESTION artifact is expired.
          return { count: where.task === "MATTER_QUESTION" ? 1 : 0 };
        },
      },
      aiRun: { deleteMany: async () => { runDeletes.push(1); return { count: 0 }; } },
    } as unknown as PrismaClient;

    const now = new Date("2026-07-28T00:00:00Z");
    const summary = await purgeExpiredArtifacts(db, now);

    expect(summary.purgedArtifacts).toBe(1);
    // A cutoff was computed per task using its own retention window.
    const mq = deletes.find((d) => d.task === "MATTER_QUESTION")!;
    expect(now.getTime() - mq.cutoff).toBe(30 * DAY);
    const dc = deletes.find((d) => d.task === "DEADLINE_CANDIDATE")!;
    expect(now.getTime() - dc.cutoff).toBe(365 * DAY);
    // Run/usage telemetry is never deleted by the retention job.
    expect(runDeletes).toHaveLength(0);
  });
});

describe("purgeMatterAiData / purgeDocumentVersionIndex (firm-scoped)", () => {
  it("purges a matter's chunks and artifacts within the firm only", async () => {
    const seen: any[] = [];
    const db = {
      $transaction: async (ops: any[]) => Promise.all(ops),
      aiDocumentChunk: { deleteMany: async ({ where }: any) => { seen.push(["chunk", where]); return { count: 3 }; } },
      aiArtifact: { deleteMany: async ({ where }: any) => { seen.push(["artifact", where]); return { count: 2 }; } },
    } as unknown as PrismaClient;

    const res = await purgeMatterAiData(db, tenant, "m1");
    expect(res).toEqual({ chunks: 3, artifacts: 2 });
    // Every delete carried the firm scope.
    expect(seen.every(([, where]) => where.firmId === "firm-a")).toBe(true);
    expect(seen.find(([k]) => k === "artifact")![1].run.matterId).toBe("m1");
  });

  it("removes a document version from the index, firm-scoped", async () => {
    let where: any;
    const db = {
      aiDocumentChunk: { deleteMany: async (a: any) => { where = a.where; return { count: 5 }; } },
    } as unknown as PrismaClient;
    const res = await purgeDocumentVersionIndex(db, tenant, "ver-1");
    expect(res.chunks).toBe(5);
    expect(where).toEqual({ firmId: "firm-a", documentVersionId: "ver-1" });
  });
});

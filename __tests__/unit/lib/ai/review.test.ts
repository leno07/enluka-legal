import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { reviewArtifact, getArtifactDetail, listPendingReviews } from "@/lib/ai/review-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "reviewer-1", role: "SOLICITOR" };

type Artifact = {
  id: string;
  firmId: string;
  runId: string;
  task: string;
  reviewState: string;
  content: any;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  citations: { sourceTitle: string; locator: string; excerpt: string | null }[];
  run: any;
};

function makeDb(artifacts: Artifact[]) {
  const audit: any[] = [];
  const runUpdates: any[] = [];
  const db = {
    aiArtifact: {
      findMany: async ({ where }: any) =>
        artifacts
          .filter((a) => a.firmId === where.firmId && a.reviewState === where.reviewState)
          .map((a) => ({ id: a.id, runId: a.runId, task: a.task, createdAt: new Date("2026-07-28T00:00:00Z"), run: { matterId: "m1" } })),
      findFirst: async ({ where }: any) => {
        const a = artifacts.find((x) => x.id === where.id && x.firmId === where.firmId);
        return a ?? null;
      },
    },
    $transaction: async (fn: any) =>
      fn({
        aiArtifact: {
          updateMany: async ({ where, data }: any) => {
            const a = artifacts.find((x) => x.id === where.id && x.firmId === where.firmId && x.reviewState === where.reviewState);
            if (a) Object.assign(a, data);
          },
        },
        aiRun: {
          updateMany: async ({ where, data }: any) => runUpdates.push({ where, data }),
        },
      }),
  } as unknown as PrismaClient;
  return { db, runUpdates, audit };
}

const baseArtifact = (over: Partial<Artifact> = {}): Artifact => ({
  id: "art-1",
  firmId: "firm-a",
  runId: "run-1",
  task: "MATTER_SUMMARY",
  reviewState: "REVIEW_REQUIRED",
  content: { summary: "s" },
  reviewedBy: null,
  reviewedAt: null,
  citations: [{ sourceTitle: "Doc", locator: "chunk-1", excerpt: null }],
  run: { promptKey: "matter_summary_v1", promptVersion: 1, modelKey: "balanced-private", provider: "deterministic-fake", model: "m", risk: "LOW", createdAt: new Date("2026-07-28T00:00:00Z") },
  ...over,
});

describe("listPendingReviews", () => {
  it("returns only this firm's review-required artifacts", async () => {
    const { db } = makeDb([
      baseArtifact({ id: "mine" }),
      baseArtifact({ id: "other-firm", firmId: "firm-b" }),
      baseArtifact({ id: "done", reviewState: "APPROVED" }),
    ]);
    const pending = await listPendingReviews(db, tenant);
    expect(pending.map((p) => p.artifactId)).toEqual(["mine"]);
  });
});

describe("getArtifactDetail", () => {
  it("returns provenance and citations for an in-firm artifact", async () => {
    const { db } = makeDb([baseArtifact()]);
    const res = await getArtifactDetail(db, tenant, "art-1");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.provenance.promptKey).toBe("matter_summary_v1");
      expect(res.value.citations).toHaveLength(1);
    }
  });

  it("gives a safe 404 for another firm's artifact", async () => {
    const { db } = makeDb([baseArtifact({ firmId: "firm-b" })]);
    const res = await getArtifactDetail(db, tenant, "art-1");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

describe("reviewArtifact", () => {
  it("approves: records reviewer, syncs the run and audits", async () => {
    const artifact = baseArtifact();
    const { db, runUpdates, audit } = makeDb([artifact]);
    const res = await reviewArtifact({ db, audit: async (e) => { audit.push(e); } }, { tenant, artifactId: "art-1", decision: "APPROVE" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.reviewState).toBe("APPROVED");
    expect(artifact.reviewState).toBe("APPROVED");
    expect(artifact.reviewedBy).toBe("reviewer-1");
    expect(runUpdates[0].data.reviewState).toBe("APPROVED");
    expect(audit[0].decision).toBe("APPROVE");
  });

  it("rejects an artifact", async () => {
    const artifact = baseArtifact();
    const { db } = makeDb([artifact]);
    const res = await reviewArtifact({ db }, { tenant, artifactId: "art-1", decision: "REJECT" });
    expect(res.ok).toBe(true);
    expect(artifact.reviewState).toBe("REJECTED");
  });

  it("refuses to re-review an already-decided artifact (CONFLICT)", async () => {
    const { db } = makeDb([baseArtifact({ reviewState: "APPROVED" })]);
    const res = await reviewArtifact({ db }, { tenant, artifactId: "art-1", decision: "REJECT" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CONFLICT");
  });

  it("gives a safe 404 for another firm's artifact", async () => {
    const { db } = makeDb([baseArtifact({ firmId: "firm-b" })]);
    const res = await reviewArtifact({ db }, { tenant, artifactId: "art-1", decision: "APPROVE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { askCopilot } from "@/lib/ai/copilot-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import type { AiStore } from "@/lib/ai/run-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "u", role: "SOLICITOR" };

function fakeStore(): AiStore {
  return {
    async createRun() {
      return { id: "run-1" };
    },
    async completeRun() {
      return { artifactId: "artifact-1" };
    },
    async failRun() {},
    async recordIncident() {},
  };
}

function makeDb(opts: { matterFirmId?: string | null; chunks?: any[]; session?: { firmId: string; matterId: string } | null }) {
  const created: any[] = [];
  const db = {
    matter: {
      findFirst: async ({ where }: any) =>
        opts.matterFirmId && opts.matterFirmId === where.firmId ? { id: where.id } : null,
    },
    aiSession: {
      findFirst: async ({ where }: any) =>
        opts.session && opts.session.firmId === where.firmId && opts.session.matterId === where.matterId ? { id: where.id } : null,
      create: async ({ data }: any) => {
        created.push(data);
        return { id: "session-1" };
      },
    },
    aiDocumentChunk: {
      findMany: async ({ where }: any) =>
        (opts.chunks ?? []).filter((c) => c.firmId === where.firmId && c.matterId === where.matterId),
    },
    document: {
      findMany: async ({ where }: any) =>
        [...new Set((opts.chunks ?? []).map((c) => c.documentId))]
          .filter((id) => where.id.in.includes(id))
          .map((id) => ({ id, fileName: `Doc ${id}` })),
    },
  } as unknown as PrismaClient;
  return { db, created };
}

function deps(db: PrismaClient) {
  return {
    db,
    run: { gateway: createDefaultGateway(), store: fakeStore(), isPrivateMatterAiEnabled: () => true, killSwitch: () => false },
  };
}

const chunk = {
  id: "c1",
  firmId: "firm-a",
  matterId: "m1",
  documentId: "d1",
  documentVersionId: "v1",
  locator: "chunk-1",
  text: "The claimant must file witness statements by 14 April.",
};

describe("askCopilot", () => {
  it("answers with evidence and citations when matter sources are indexed", async () => {
    const { db, created } = makeDb({ matterFirmId: "firm-a", chunks: [chunk] });
    const res = await askCopilot(deps(db), { tenant, matterId: "m1", question: "When are witness statements due?" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.sessionId).toBe("session-1");
      expect(res.value.evidenceAvailable).toBe(true);
      expect(res.value.citations.length).toBeGreaterThan(0);
      expect(res.value.reviewState).toBe("REVIEW_REQUIRED");
    }
    expect(created).toHaveLength(1);
  });

  it("states evidence is unavailable when nothing is indexed", async () => {
    const { db } = makeDb({ matterFirmId: "firm-a", chunks: [] });
    const res = await askCopilot(deps(db), { tenant, matterId: "m1", question: "Any deadlines?" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.evidenceAvailable).toBe(false);
      expect(res.value.citations).toHaveLength(0);
    }
  });

  it("refuses a matter outside the caller's firm", async () => {
    const { db } = makeDb({ matterFirmId: null });
    const res = await askCopilot(deps(db), { tenant, matterId: "m1", question: "x" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });

  it("refuses a session that is not the caller's", async () => {
    const { db } = makeDb({ matterFirmId: "firm-a", chunks: [], session: null });
    const res = await askCopilot(deps(db), { tenant, matterId: "m1", question: "x", sessionId: "foreign" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

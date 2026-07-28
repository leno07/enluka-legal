import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { extractDeadlineCandidates, validateDeadlineCandidate } from "@/lib/ai/deadline-candidate-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import type { AiStore } from "@/lib/ai/run-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "solicitor-1", role: "SOLICITOR" };

const noopStore: AiStore = {
  async createRun() { return { id: "run-1" }; },
  async completeRun() { return { artifactId: "art-1" }; },
  async failRun() {},
  async recordIncident() {},
};

const runDeps = () => ({ gateway: createDefaultGateway(), store: noopStore, isPrivateMatterAiEnabled: () => true, killSwitch: () => false });

describe("extractDeadlineCandidates", () => {
  function extractDb() {
    const created: any[] = [];
    const chunk = { id: "c1", firmId: "firm-a", matterId: "m1", documentId: "doc-1", documentVersionId: "ver-1", locator: "chunk-1", text: "The claimant shall file witness statements by 14 April 2026 and exchange expert reports within 28 days." };
    const db = {
      aiDocumentChunk: { findMany: async ({ where }: any) => (where.firmId === "firm-a" && where.matterId === "m1" ? [chunk] : []) },
      document: { findMany: async () => [{ id: "doc-1", fileName: "Court_Order.pdf" }] },
      aiDeadlineCandidate: { create: async ({ data }: any) => { created.push(data); return { id: `cand-${created.length}` }; } },
    } as unknown as PrismaClient;
    return { db, created };
  }

  it("extracts candidates and calculates dates deterministically (never creates a key date)", async () => {
    const { db, created } = extractDb();
    const res = await extractDeadlineCandidates({ db, run: runDeps() }, { tenant, matterId: "m1" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.candidatesCreated).toBe(2);
    // Each candidate is REVIEW_REQUIRED — none is a key date.
    expect(created.every((c) => c.status === "REVIEW_REQUIRED")).toBe(true);
    // Stated absolute date resolved; relative-only left unresolved for a human.
    const stated = created.find((c) => c.statedDate);
    expect(stated.calculatedDate.toISOString().slice(0, 10)).toBe("2026-04-14");
    const relative = created.find((c) => !c.statedDate);
    expect(relative.calculatedDate).toBeNull();
    expect(relative.calculationBasis).toBe("unresolved");
  });

  it("refuses when no source documents are indexed", async () => {
    const { db } = extractDb();
    const res = await extractDeadlineCandidates({ db, run: runDeps() }, { tenant, matterId: "other" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

describe("validateDeadlineCandidate", () => {
  function makeDb(candidate: any, matterInFirm = true) {
    const state: any = { candidate: { ...candidate }, keyDates: [] as any[] };
    const db = {
      aiDeadlineCandidate: {
        findFirst: async ({ where }: any) => (state.candidate && state.candidate.id === where.id && state.candidate.firmId === where.firmId ? state.candidate : null),
        updateMany: async ({ where, data }: any) => { if (state.candidate.id === where.id && state.candidate.firmId === where.firmId) Object.assign(state.candidate, data); return { count: 1 }; },
      },
      matter: { findFirst: async ({ where }: any) => (matterInFirm && where.firmId === "firm-a" ? { id: where.id } : null) },
      keyDate: { create: async ({ data }: any) => { const k = { id: "kd-1", ...data }; state.keyDates.push(k); return { id: k.id }; } },
    } as unknown as PrismaClient;
    return { db, state };
  }

  const base = { id: "cand-1", firmId: "firm-a", matterId: "m1", obligation: "File witness statements", calculatedDate: new Date("2026-04-14T00:00:00Z"), status: "REVIEW_REQUIRED" };

  it("APPROVE creates a key date via the ordinary service and marks the candidate EXECUTED", async () => {
    const { db, state } = makeDb(base);
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.keyDateId).toBe("kd-1");
    expect(state.keyDates).toHaveLength(1);
    expect(state.keyDates[0]).toMatchObject({ matterId: "m1", keyDateOwnerId: "solicitor-1" });
    expect(state.candidate.status).toBe("EXECUTED");
    expect(state.candidate.createdKeyDateId).toBe("kd-1");
  });

  it("uses a human-edited date over the calculated one", async () => {
    const { db, state } = makeDb(base);
    await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE", editedDate: "2026-05-01" });
    expect(state.keyDates[0].dueDate.toISOString().slice(0, 10)).toBe("2026-05-01");
  });

  it("refuses to approve an unresolved candidate with no date", async () => {
    const { db, state } = makeDb({ ...base, calculatedDate: null });
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
    expect(state.keyDates).toHaveLength(0);
  });

  it("REJECT records the decision and creates no key date", async () => {
    const { db, state } = makeDb(base);
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "REJECT", reason: "Duplicate" });
    expect(res.ok).toBe(true);
    expect(state.candidate.status).toBe("REJECTED");
    expect(state.keyDates).toHaveLength(0);
  });

  it("refuses to re-validate an executed candidate (CONFLICT)", async () => {
    const { db } = makeDb({ ...base, status: "EXECUTED" });
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CONFLICT");
  });

  it("gives a safe 404 for another firm's candidate", async () => {
    const { db } = makeDb({ ...base, firmId: "firm-b" });
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });

  it("refuses to create a key date on a matter outside the firm", async () => {
    const { db } = makeDb(base, false);
    const res = await validateDeadlineCandidate({ db }, { tenant, candidateId: "cand-1", decision: "APPROVE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

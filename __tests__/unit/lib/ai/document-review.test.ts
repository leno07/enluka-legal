import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { analyzeDocumentVersion, reviewDocumentCandidate } from "@/lib/ai/document-review-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import type { AiStore } from "@/lib/ai/run-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "sol-1", role: "SOLICITOR" };
const noopStore: AiStore = { async createRun() { return { id: "run-1" }; }, async completeRun() { return { artifactId: "a" }; }, async failRun() {}, async recordIncident() {} };
const runDeps = () => ({ gateway: createDefaultGateway(), store: noopStore, isPrivateMatterAiEnabled: () => true, killSwitch: () => false });

describe("analyzeDocumentVersion", () => {
  function db() {
    const created: any[] = [];
    const chunk = { id: "c1", firmId: "firm-a", matterId: "m1", documentId: "doc-1", documentVersionId: "ver-1", locator: "chunk-1", text: "The claimant Margaret Reynolds; a construction dispute." };
    const d = {
      aiDocumentChunk: { findMany: async ({ where }: any) => (where.firmId === "firm-a" && where.documentVersionId === "ver-1" ? [chunk] : []) },
      document: { findMany: async () => [{ id: "doc-1", fileName: "Court_Order.pdf" }] },
      aiDocumentCandidate: { create: async ({ data }: any) => { created.push(data); return { id: `cand-${created.length}` }; } },
    } as unknown as PrismaClient;
    return { db: d, created };
  }

  it("extracts atomic candidates and persists them REVIEW_REQUIRED (no domain write)", async () => {
    const { db: d, created } = db();
    const res = await analyzeDocumentVersion({ db: d, run: runDeps() }, { tenant, matterId: "m1", documentId: "doc-1", documentVersionId: "ver-1" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.candidatesCreated).toBe(4);
    expect(created.every((c) => c.status === "REVIEW_REQUIRED")).toBe(true);
    expect(created.map((c) => c.type)).toContain("DOCUMENT_CLASSIFICATION");
  });

  it("refuses a document version that is not indexed", async () => {
    const { db: d } = db();
    const res = await analyzeDocumentVersion({ db: d, run: runDeps() }, { tenant, matterId: "m1", documentId: "doc-1", documentVersionId: "other" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

describe("reviewDocumentCandidate", () => {
  function makeDb(candidate: any, matterInFirm = true) {
    const state: any = { candidate: { ...candidate }, notes: [] as any[], categoryUpdates: [] as any[] };
    const d = {
      aiDocumentCandidate: {
        findFirst: async ({ where }: any) => (state.candidate.id === where.id && state.candidate.firmId === where.firmId ? state.candidate : null),
        updateMany: async ({ where, data }: any) => { if (state.candidate.id === where.id) Object.assign(state.candidate, data); return { count: 1 }; },
      },
      document: { updateMany: async ({ where, data }: any) => { if (where.matter.firmId === "firm-a") { state.categoryUpdates.push({ id: where.id, ...data }); return { count: 1 }; } return { count: 0 }; } },
      matter: { findFirst: async ({ where }: any) => (matterInFirm && where.firmId === "firm-a" ? { id: where.id } : null) },
      matterNote: { create: async ({ data }: any) => { const n = { id: "note-1", ...data }; state.notes.push(n); return { id: n.id }; } },
    } as unknown as PrismaClient;
    return { db: d, state };
  }

  const classification = { id: "cand-1", firmId: "firm-a", matterId: "m1", documentId: "doc-1", type: "DOCUMENT_CLASSIFICATION", label: "Suggested classification", detail: "COURT_ORDER", sourceLocator: "chunk-1", status: "REVIEW_REQUIRED" };
  const fact = { ...classification, id: "cand-2", type: "KEY_FACT", label: "Delay of 203 days", detail: null };

  it("ACCEPT a classification updates the document category via the ordinary service", async () => {
    const { db: d, state } = makeDb(classification);
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "ACCEPT" });
    expect(res.ok).toBe(true);
    expect(state.categoryUpdates[0]).toMatchObject({ id: "doc-1", category: "COURT_ORDER" });
    expect(state.candidate.status).toBe("EXECUTED");
    expect(state.notes).toHaveLength(0);
  });

  it("ACCEPT a non-classification records a matter note", async () => {
    const { db: d, state } = makeDb(fact);
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-2", decision: "ACCEPT" });
    expect(res.ok).toBe(true);
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0].source).toBe("AI_DERIVED");
    expect(state.candidate.status).toBe("EXECUTED");
  });

  it("rejects an invalid classification value", async () => {
    const { db: d } = makeDb({ ...classification, detail: "NONSENSE" });
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "ACCEPT" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
  });

  it("REJECT records the decision and writes nothing", async () => {
    const { db: d, state } = makeDb(fact);
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-2", decision: "REJECT" });
    expect(res.ok).toBe(true);
    expect(state.candidate.status).toBe("REJECTED");
    expect(state.notes).toHaveLength(0);
  });

  it("refuses to re-review an executed candidate (CONFLICT)", async () => {
    const { db: d } = makeDb({ ...fact, status: "EXECUTED" });
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-2", decision: "ACCEPT" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CONFLICT");
  });

  it("gives a safe 404 for another firm's candidate", async () => {
    const { db: d } = makeDb({ ...fact, firmId: "firm-b" });
    const res = await reviewDocumentCandidate({ db: d }, { tenant, candidateId: "cand-2", decision: "ACCEPT" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

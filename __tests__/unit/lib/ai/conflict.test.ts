import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { runConflictCheck, reviewConflictCandidate } from "@/lib/ai/conflict-service";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";
import type { AiStore } from "@/lib/ai/run-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "sol-1", role: "SOLICITOR" };
const noopStore: AiStore = { async createRun() { return { id: "run-1" }; }, async completeRun() { return { artifactId: "a" }; }, async failRun() {}, async recordIncident() {} };
const runDeps = () => ({ gateway: createDefaultGateway(), store: noopStore, isPrivateMatterAiEnabled: () => true, killSwitch: () => false });

function makeDb() {
  const created: any = { checks: [], candidates: [] };
  const db = {
    contact: { findMany: async () => [{ id: "c1", displayName: "Sterling Bank UK" }] },
    matter: { findMany: async () => [{ id: "m1", clientName: "Acme Holdings Ltd", reference: "MAT-1" }] },
    aiConflictCheck: { create: async ({ data }: any) => { const k = { id: "check-1", ...data }; created.checks.push(k); return { id: k.id }; } },
    aiConflictCandidate: { create: async ({ data }: any) => { created.candidates.push(data); return { id: `cand-${created.candidates.length}` }; } },
  } as unknown as PrismaClient;
  return { db, created };
}

describe("runConflictCheck", () => {
  it("finds potential conflicts for provided names and persists a check + candidates", async () => {
    const { db, created } = makeDb();
    const res = await runConflictCheck({ db }, { tenant, names: ["Sterling Bank UK Ltd", "Zephyr Co"] });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.candidatesCreated).toBeGreaterThan(0);
    expect(created.checks).toHaveLength(1);
    // The matched candidate is against the existing Sterling Bank contact.
    expect(created.candidates.some((c: any) => c.matchedPartyId === "c1" && c.status === "REVIEW_REQUIRED")).toBe(true);
  });

  it("extracts names from enquiry text via a governed run", async () => {
    const { db, created } = makeDb();
    const res = await runConflictCheck({ db, run: runDeps() }, { tenant, enquiryText: "Our client Sterling Bank UK is in dispute with Acme Holdings." });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.names.length).toBeGreaterThan(0);
    expect(created.candidates.length).toBeGreaterThan(0);
  });

  it("refuses when no names and no enquiry text are given", async () => {
    const { db } = makeDb();
    const res = await runConflictCheck({ db }, { tenant });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
  });
});

describe("reviewConflictCandidate", () => {
  function db(candidate: any) {
    const state = { candidate: { ...candidate } };
    const d = {
      aiConflictCandidate: {
        findFirst: async ({ where }: any) => (state.candidate.id === where.id && state.candidate.firmId === where.firmId ? state.candidate : null),
        updateMany: async ({ where, data }: any) => { if (state.candidate.id === where.id) Object.assign(state.candidate, data); return { count: 1 }; },
      },
    } as unknown as PrismaClient;
    return { db: d, state };
  }
  const base = { id: "cand-1", firmId: "firm-a", status: "REVIEW_REQUIRED" };

  it("CLEAR marks the candidate CLEARED (a human decision)", async () => {
    const { db: d, state } = db(base);
    const res = await reviewConflictCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "CLEAR" });
    expect(res.ok).toBe(true);
    expect(state.candidate.status).toBe("CLEARED");
    expect(state.candidate.reviewedById).toBe("sol-1");
  });

  it("requires a reason to confirm a conflict", async () => {
    const { db: d } = db(base);
    const res = await reviewConflictCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "CONFLICT" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
  });

  it("CONFLICT with a reason marks it CONFLICTED", async () => {
    const { db: d, state } = db(base);
    const res = await reviewConflictCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "CONFLICT", reason: "Acts against our existing client" });
    expect(res.ok).toBe(true);
    expect(state.candidate.status).toBe("CONFLICTED");
  });

  it("refuses to re-review a decided candidate (CONFLICT code)", async () => {
    const { db: d } = db({ ...base, status: "CLEARED" });
    const res = await reviewConflictCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "CLEAR" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CONFLICT");
  });

  it("gives a safe 404 for another firm's candidate", async () => {
    const { db: d } = db({ ...base, firmId: "firm-b" });
    const res = await reviewConflictCandidate({ db: d }, { tenant, candidateId: "cand-1", decision: "CLEAR" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});

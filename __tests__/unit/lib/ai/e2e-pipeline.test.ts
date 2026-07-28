import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { indexDocumentVersion, type DocumentTextSource } from "@/lib/ai/retrieval/indexing-service";
import { listRecentChunks } from "@/lib/ai/retrieval/retrieval-service";
import { runAi } from "@/lib/ai/run-service";
import { askCopilot } from "@/lib/ai/copilot-service";
import { reviewArtifact } from "@/lib/ai/review-service";
import { acceptArtifactAction } from "@/lib/ai/action-executor";
import { purgeExpiredArtifacts } from "@/lib/ai/retention-service";
import { createPrismaAiStore } from "@/lib/ai/prisma-ai-store";
import { createDefaultGateway } from "@/lib/ai/gateway-factory";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * End-to-end integration: proves the Private Matter AI milestones (3A-3F) compose
 * as one governed pipeline over a shared in-memory store, and that the safety
 * invariants hold across the whole flow:
 *   index -> summarise (source-grounded) -> Copilot Q&A -> human review ->
 *   accept as a matter note (ordinary service) -> retention purge.
 */

const FIRM = "firm-a";
const tenant: TenantContext = { firmId: FIRM, userId: "solicitor-1", role: "SOLICITOR" };

function makeInMemoryDb() {
  const db: any = {
    _chunks: [] as any[],
    _runs: [] as any[],
    _artifacts: [] as any[],
    _citations: [] as any[],
    _usage: [] as any[],
    _incidents: [] as any[],
    _sessions: [] as any[],
    _notes: [] as any[],
    _versions: [{ id: "ver-1", firmId: FIRM, documentId: "doc-1", status: "ACTIVE" }],
    _documents: [{ id: "doc-1", fileName: "Directions Order.pdf", matterFirmId: FIRM }],
    _matters: [{ id: "m1", firmId: FIRM }],
  };

  const run = (id: string) => db._runs.find((r: any) => r.id === id);

  db.$transaction = async (arg: any) =>
    Array.isArray(arg) ? Promise.all(arg) : arg(db);

  db.documentVersion = {
    findFirst: async ({ where }: any) =>
      db._versions.find((v: any) => v.id === where.id && v.firmId === where.firmId && v.documentId === where.documentId) ?? null,
  };
  db.matter = {
    findFirst: async ({ where }: any) => db._matters.find((m: any) => m.id === where.id && m.firmId === where.firmId) ?? null,
  };
  db.document = {
    findMany: async ({ where }: any) =>
      db._documents.filter((d: any) => where.id.in.includes(d.id) && d.matterFirmId === where.matter.firmId).map((d: any) => ({ id: d.id, fileName: d.fileName })),
  };
  db.aiDocumentChunk = {
    createMany: async ({ data }: any) => { db._chunks.push(...data.map((d: any, i: number) => ({ id: `chunk-${db._chunks.length + i}`, indexedAt: new Date(), ...d }))); return { count: data.length }; },
    deleteMany: async ({ where }: any) => { const before = db._chunks.length; db._chunks = db._chunks.filter((c: any) => !(c.firmId === where.firmId && (where.documentVersionId ? c.documentVersionId === where.documentVersionId : true) && (where.matterId ? c.matterId === where.matterId : true))); return { count: before - db._chunks.length }; },
    findMany: async ({ where, take }: any) => db._chunks.filter((c: any) => c.firmId === where.firmId && c.matterId === where.matterId).slice(0, take ?? 100),
    count: async ({ where }: any) => db._chunks.filter((c: any) => c.firmId === where.firmId).length,
  };
  db.aiRun = {
    create: async ({ data }: any) => { const r = { id: `run-${db._runs.length}`, ...data }; db._runs.push(r); return { id: r.id }; },
    update: async ({ where, data }: any) => { Object.assign(run(where.id), data); return {}; },
    updateMany: async ({ where, data }: any) => { const r = run(where.id); if (r && r.firmId === where.firmId) Object.assign(r, data); return { count: 1 }; },
  };
  db.aiArtifact = {
    create: async ({ data }: any) => { const a = { id: `art-${db._artifacts.length}`, createdAt: new Date(), ...data }; db._artifacts.push(a); return { id: a.id }; },
    findFirst: async ({ where }: any) => {
      const a = db._artifacts.find((x: any) => x.id === where.id && x.firmId === where.firmId);
      if (!a) return null;
      return { ...a, run: { matterId: run(a.runId)?.matterId ?? null } };
    },
    updateMany: async ({ where, data }: any) => { const a = db._artifacts.find((x: any) => x.id === where.id && x.firmId === where.firmId && x.reviewState === where.reviewState); if (a) Object.assign(a, data); return { count: a ? 1 : 0 }; },
    deleteMany: async ({ where }: any) => { const before = db._artifacts.length; db._artifacts = db._artifacts.filter((a: any) => !(a.task === where.task && a.createdAt < where.createdAt.lt)); return { count: before - db._artifacts.length }; },
    count: async ({ where }: any) => db._artifacts.filter((a: any) => a.firmId === where.firmId).length,
  };
  db.aiCitation = { createMany: async ({ data }: any) => { db._citations.push(...data); return { count: data.length }; } };
  db.aiUsage = { create: async ({ data }: any) => { db._usage.push(data); return {}; } };
  db.aiIncident = { create: async ({ data }: any) => { db._incidents.push(data); return {}; } };
  db.aiSession = {
    findFirst: async ({ where }: any) => db._sessions.find((s: any) => s.id === where.id && s.firmId === where.firmId && (where.matterId ? s.matterId === where.matterId : true)) ?? null,
    create: async ({ data }: any) => { const s = { id: `session-${db._sessions.length}`, ...data }; db._sessions.push(s); return { id: s.id }; },
  };
  db.matterNote = { create: async ({ data }: any) => { const n = { id: `note-${db._notes.length}`, ...data }; db._notes.push(n); return { id: n.id }; } };

  return db as PrismaClient & Record<string, any>;
}

const textSource = (text: string): DocumentTextSource => ({ getText: async () => text });

function runDeps(db: PrismaClient) {
  return { gateway: createDefaultGateway(), store: createPrismaAiStore(db), isPrivateMatterAiEnabled: () => true, killSwitch: () => false };
}

describe("Private Matter AI — end-to-end governed pipeline", () => {
  it("indexes, summarises, answers, reviews, actions and purges — with invariants intact", async () => {
    const db = makeInMemoryDb();

    // 1. Index a document version's extracted text.
    const indexed = await indexDocumentVersion(db, tenant, { documentId: "doc-1", documentVersionId: "ver-1", matterId: "m1" }, textSource("The claimant must file and serve witness statements by 14 April. A construction dispute concerning delay and defects."));
    expect(indexed.ok).toBe(true);
    if (indexed.ok) expect(indexed.value.chunksIndexed).toBeGreaterThan(0);

    // 2. Source-grounded matter summary using indexed content.
    const context = await listRecentChunks(db, tenant, "m1", 12);
    expect(context.length).toBeGreaterThan(0);
    const summary = await runAi(runDeps(db), { tenant, task: "MATTER_SUMMARY", promptKey: "matter_summary_v1", input: { matterId: "m1" }, context, matterId: "m1" });
    expect(summary.ok).toBe(true);
    if (summary.ok) {
      expect(summary.value.reviewState).toBe("REVIEW_REQUIRED");
      expect(summary.value.citations.length).toBeGreaterThan(0); // source-linked
    }

    // 3. Matter Copilot Q&A (retrieval + governed run), grouped in a session.
    const turn = await askCopilot({ db, run: runDeps(db) }, { tenant, matterId: "m1", question: "When must witness statements be served?" });
    expect(turn.ok).toBe(true);
    let copilotArtifactId = "";
    if (turn.ok) {
      expect(turn.value.evidenceAvailable).toBe(true);
      expect(turn.value.citations.length).toBeGreaterThan(0);
      copilotArtifactId = turn.value.artifactId;
    }

    // 4. Human review — approve the Copilot answer.
    const approved = await reviewArtifact({ db }, { tenant, artifactId: copilotArtifactId, decision: "APPROVE" });
    expect(approved.ok).toBe(true);
    if (approved.ok) expect(approved.value.reviewState).toBe("APPROVED");

    // 5. Accept the approved artifact -> ordinary service writes a matter note.
    const accepted = await acceptArtifactAction({ db }, { tenant, artifactId: copilotArtifactId, actionType: "SAVE_AS_MATTER_NOTE" });
    expect(accepted.ok).toBe(true);
    expect((db as any)._notes).toHaveLength(1);
    expect((db as any)._notes[0]).toMatchObject({ firmId: FIRM, matterId: "m1", source: "AI_DERIVED" });

    // Invariant: the model only ever wrote ai_* records + (via human accept) one note.
    // No deadlines, no money, no filings were created anywhere.
    expect((db as any)._runs.length).toBeGreaterThan(0);
    expect((db as any)._incidents).toHaveLength(0);

    // 6. Retention purge far in the future removes all artifact content.
    const future = new Date(Date.now() + 1000 * 24 * 60 * 60 * 1000);
    const purge = await purgeExpiredArtifacts(db, future);
    expect(purge.purgedArtifacts).toBeGreaterThan(0);
    expect((db as any)._artifacts).toHaveLength(0);
  });

  it("refuses cross-firm access at every stage", async () => {
    const db = makeInMemoryDb();
    const otherFirm: TenantContext = { firmId: "firm-b", userId: "x", role: "SOLICITOR" };

    // Index in firm-a, then firm-b must retrieve nothing and be refused on the matter.
    await indexDocumentVersion(db, tenant, { documentId: "doc-1", documentVersionId: "ver-1", matterId: "m1" }, textSource("Confidential firm-a content."));
    const foreignContext = await listRecentChunks(db, otherFirm, "m1", 12);
    expect(foreignContext).toHaveLength(0);

    const foreignCopilot = await askCopilot({ db, run: runDeps(db) }, { tenant: otherFirm, matterId: "m1", question: "What does it say?" });
    expect(foreignCopilot.ok).toBe(false);
    if (!foreignCopilot.ok) expect(foreignCopilot.error.code).toBe("NOT_FOUND");
  });
});

import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { indexDocumentVersion, type DocumentTextSource } from "@/lib/ai/retrieval/indexing-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "u", role: "SUPERVISOR" };

function makeDb(version: { firmId: string; status: string } | null) {
  const state = { created: 0, deleted: 0 };
  const db = {
    documentVersion: {
      findFirst: async ({ where }: any) =>
        version && version.firmId === where.firmId ? { id: where.id, status: version.status } : null,
    },
    $transaction: async (fn: any) =>
      fn({
        aiDocumentChunk: {
          deleteMany: async () => {
            state.deleted++;
          },
          createMany: async ({ data }: any) => {
            state.created += data.length;
          },
        },
      }),
  } as unknown as PrismaClient;
  return { db, state };
}

const textSource = (text: string | null): DocumentTextSource => ({ getText: async () => text });

describe("indexDocumentVersion", () => {
  const input = { documentId: "d1", documentVersionId: "v1", matterId: "m1" };

  it("refuses a version outside the caller's firm", async () => {
    const { db } = makeDb({ firmId: "firm-b", status: "ACTIVE" });
    const res = await indexDocumentVersion(db, tenant, input, textSource("hello"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });

  it("refuses a non-active version", async () => {
    const { db } = makeDb({ firmId: "firm-a", status: "SUPERSEDED" });
    const res = await indexDocumentVersion(db, tenant, input, textSource("hello"));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("INVALID_INPUT");
  });

  it("reports when no extracted text is available", async () => {
    const { db } = makeDb({ firmId: "firm-a", status: "ACTIVE" });
    const res = await indexDocumentVersion(db, tenant, input, textSource(null));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("DEPENDENCY_UNAVAILABLE");
  });

  it("indexes chunks idempotently (clears prior chunks first)", async () => {
    const { db, state } = makeDb({ firmId: "firm-a", status: "ACTIVE" });
    const res = await indexDocumentVersion(db, tenant, input, textSource("A paragraph.\n\nAnother paragraph."));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.chunksIndexed).toBeGreaterThan(0);
    expect(state.deleted).toBe(1);
    expect(state.created).toBeGreaterThan(0);
  });
});

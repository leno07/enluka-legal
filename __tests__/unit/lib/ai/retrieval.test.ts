import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { scoreChunks, tokenise, retrieveContext, type RetrievableChunk } from "@/lib/ai/retrieval/retrieval-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "u", role: "SOLICITOR" };

const chunk = (over: Partial<RetrievableChunk>): RetrievableChunk => ({
  id: "c",
  firmId: "firm-a",
  matterId: "m1",
  documentId: "d1",
  documentVersionId: "v1",
  locator: "chunk-1",
  text: "",
  ...over,
});

describe("tokenise / scoreChunks", () => {
  it("drops stopwords and short tokens", () => {
    expect(tokenise("The claimant is at the court")).toEqual(["claimant", "court"]);
  });

  it("ranks the most relevant chunk first", () => {
    const chunks = [
      chunk({ id: "a", text: "The weather was fine that day." }),
      chunk({ id: "b", text: "The claimant must file witness statements before the hearing." }),
    ];
    const ranked = scoreChunks("witness statements hearing", chunks);
    expect(ranked[0].chunk.id).toBe("b");
  });

  it("returns nothing when no query term matches", () => {
    const ranked = scoreChunks("zebra", [chunk({ text: "construction dispute" })]);
    expect(ranked).toHaveLength(0);
  });
});

describe("retrieveContext (permission filtering)", () => {
  function makeDb(rows: RetrievableChunk[]) {
    return {
      aiDocumentChunk: {
        findMany: async ({ where }: any) =>
          rows.filter((r) => r.firmId === where.firmId && r.matterId === where.matterId),
      },
      document: {
        findMany: async ({ where }: any) =>
          [...new Set(rows.map((r) => r.documentId))]
            .filter((id) => where.id.in.includes(id))
            .map((id) => ({ id, fileName: `Doc ${id}` })),
      },
    } as unknown as PrismaClient;
  }

  it("returns only firm- and matter-scoped chunks, ranked", async () => {
    const db = makeDb([
      chunk({ id: "match", text: "witness statements must be filed", documentId: "d1" }),
      chunk({ id: "other-matter", matterId: "m2", text: "witness statements" }),
    ]);
    const res = await retrieveContext(db, tenant, { matterId: "m1", query: "witness statements" });
    expect(res.map((r) => r.id)).toEqual(["match"]);
    expect(res[0].title).toBe("Doc d1");
    expect(res[0].firmId).toBe("firm-a");
  });

  it("never returns another firm's chunk even if the query would match", async () => {
    const db = makeDb([chunk({ id: "foreign", firmId: "firm-b", text: "witness statements" })]);
    const res = await retrieveContext(db, tenant, { matterId: "m1", query: "witness statements" });
    expect(res).toHaveLength(0);
  });
});

import { describe, it, expect, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { TenantRepository, TenantScopeError } from "@/lib/tenant-repository";

/* eslint-disable @typescript-eslint/no-explicit-any */

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

/** In-memory documents + matters honouring firm scoping through matter.firmId. */
function makeDb() {
  const matters = [
    { id: "m-a", firmId: "firm-a" },
    { id: "m-b", firmId: "firm-b" },
  ];
  const documents = [
    { id: "d-a", matterId: "m-a", description: "A" },
    { id: "d-b", matterId: "m-b", description: "B" },
  ];
  const parentFirm = (matterId: string) => matters.find((m) => m.id === matterId)?.firmId;
  const matches = (doc: any, where: any) =>
    (!where.id || doc.id === where.id) &&
    (!where.matter?.firmId || parentFirm(doc.matterId) === where.matter.firmId);
  const db = {
    matter: {
      findFirst: (args: any) =>
        Promise.resolve(matters.find((m) => m.id === args.where.id && m.firmId === args.where.firmId) ?? null),
    },
    document: {
      updateMany: (args: any) => {
        const hit = documents.filter((d) => matches(d, args.where));
        hit.forEach((d) => Object.assign(d, args.data));
        return Promise.resolve({ count: hit.length });
      },
      create: (args: any) => {
        documents.push({ id: "d-new", ...args.data });
        return Promise.resolve({ id: "d-new" });
      },
    },
  } as unknown as PrismaClient;
  return { db, documents };
}

const ctxA: TenantContext = { firmId: "firm-a", userId: "u-a", role: "SOLICITOR" };

describe("Document repository — tenant boundaries", () => {
  it("updates own document metadata; a cross-firm update affects zero rows", async () => {
    const { db, documents } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.documents.updateById("d-a", { description: "edited" })).count).toBe(1);
    expect((await repo.documents.updateById("d-b", { description: "hax" })).count).toBe(0);
    expect(documents.find((d) => d.id === "d-b")?.description).toBe("B");
  });

  it("refuses to create a document under a cross-firm matter (upload safety)", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await expect(
      repo.documents.createForMatter({
        matterId: "m-b",
        uploadedBy: "u-a",
        fileName: "x.pdf",
        fileSize: 1,
        mimeType: "application/pdf",
        storageKey: "firm-a/m-b/1-doc.pdf",
      }),
    ).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("allows creating a document under an owned matter", async () => {
    const { db, documents } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await repo.documents.createForMatter({
      matterId: "m-a",
      uploadedBy: "u-a",
      fileName: "x.pdf",
      fileSize: 1,
      mimeType: "application/pdf",
      storageKey: "firm-a/m-a/1-doc.pdf",
    });
    expect(documents.some((d) => d.id === "d-new")).toBe(true);
  });
});

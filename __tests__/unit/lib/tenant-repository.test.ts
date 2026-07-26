import { describe, it, expect, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { TenantRepository, TenantScopeError } from "@/lib/tenant-repository";

/* eslint-disable @typescript-eslint/no-explicit-any */

// The repository imports the real prisma singleton only as a constructor default.
// Every test injects an in-memory client, so mock the singleton to avoid loading
// the generated Prisma client (which need not be generated to run unit tests).
// `vi.mock` is hoisted above the imports at transform time, so this applies
// before `@/lib/tenant-repository` (and its `@/lib/prisma` import) load.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

/**
 * In-memory fake Prisma that honours the exact query shapes the repository
 * uses (`firmId` scalars and one level of `matter: { firmId }` relation filter).
 * This lets us verify BEHAVIOUR (Firm A cannot touch Firm B rows) as well as
 * that Prisma receives the authenticated `firmId`.
 */
type Row = Record<string, any>;

function makeDb() {
  const matters: Row[] = [
    { id: "m-a", firmId: "firm-a", title: "A" },
    { id: "m-b", firmId: "firm-b", title: "B" },
  ];
  const documents: Row[] = [
    { id: "d-a", matterId: "m-a", fileName: "a.pdf" },
    { id: "d-b", matterId: "m-b", fileName: "b.pdf" },
  ];
  const keyDates: Row[] = [
    { id: "k-a", matterId: "m-a" },
    { id: "k-b", matterId: "m-b" },
  ];
  const calls: Array<{ model: string; op: string; args: any }> = [];

  const parentFirmId = (matterId: unknown) =>
    matters.find((m) => m.id === matterId)?.firmId;

  const matches = (row: Row, where: Row = {}): boolean => {
    for (const [k, v] of Object.entries(where)) {
      if (k === "matter" && v && typeof v === "object") {
        if ((v as Row).firmId !== parentFirmId(row.matterId)) return false;
      } else if (row[k] !== v) {
        return false;
      }
    }
    return true;
  };

  const delegate = (model: string, store: Row[]) => ({
    findFirst: (args: any) => {
      calls.push({ model, op: "findFirst", args });
      return Promise.resolve(store.find((r) => matches(r, args?.where)) ?? null);
    },
    findMany: (args: any) => {
      calls.push({ model, op: "findMany", args });
      return Promise.resolve(store.filter((r) => matches(r, args?.where)));
    },
    create: (args: any) => {
      calls.push({ model, op: "create", args });
      const row = { ...args.data };
      store.push(row);
      return Promise.resolve(row);
    },
    updateMany: (args: any) => {
      calls.push({ model, op: "updateMany", args });
      const hit = store.filter((r) => matches(r, args?.where));
      hit.forEach((r) => Object.assign(r, args.data));
      return Promise.resolve({ count: hit.length });
    },
    deleteMany: (args: any) => {
      calls.push({ model, op: "deleteMany", args });
      const idx: number[] = [];
      store.forEach((r, i) => matches(r, args?.where) && idx.push(i));
      idx.reverse().forEach((i) => store.splice(i, 1));
      return Promise.resolve({ count: idx.length });
    },
  });

  const db = {
    matter: delegate("matter", matters),
    document: delegate("document", documents),
    keyDate: delegate("keyDate", keyDates),
  } as unknown as PrismaClient;

  return { db, calls, matters, documents, keyDates };
}

const ctxA: TenantContext = { firmId: "firm-a", userId: "u-a", role: "ADMIN" };

const lastCall = (calls: Array<{ op: string; args: any }>, op: string) =>
  [...calls].reverse().find((c) => c.op === op);

describe("TenantRepository — Matter (direct-firm)", () => {
  it("Firm A can read its own matter", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect(await repo.matters.findById("m-a")).toMatchObject({ id: "m-a" });
  });

  it("Firm A cannot read a Firm B matter", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect(await repo.matters.findById("m-b")).toBeNull();
  });

  it("Firm A cannot update a Firm B matter", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    const { count } = await repo.matters.updateById("m-b", { title: "hijack" });
    expect(count).toBe(0);
    expect(matters.find((m) => m.id === "m-b")?.title).toBe("B"); // unchanged
  });

  it("Firm A cannot delete a Firm B matter", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    const { count } = await repo.matters.deleteById("m-b");
    expect(count).toBe(0);
    expect(matters.some((m) => m.id === "m-b")).toBe(true); // still present
  });

  it("Firm A can delete its own matter", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    const { count } = await repo.matters.deleteById("m-a");
    expect(count).toBe(1);
    expect(matters.some((m) => m.id === "m-a")).toBe(false);
  });

  it("a client-submitted firmId cannot override the authenticated firm on create", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await repo.matters.create({ title: "New", firmId: "firm-b" } as any);
    const created = matters.find((m) => m.title === "New");
    expect(created?.firmId).toBe("firm-a");
  });

  it("passes the authenticated firmId to Prisma on reads", async () => {
    const { db, calls } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await repo.matters.findById("m-a");
    expect(lastCall(calls, "findFirst")?.args.where.firmId).toBe("firm-a");
  });
});

describe("TenantRepository — Document (parent-scoped)", () => {
  it("Firm A can read its own document; not a Firm B document", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect(await repo.documents.findById("d-a")).toMatchObject({ id: "d-a" });
    expect(await repo.documents.findById("d-b")).toBeNull();
  });

  it("Firm A cannot delete a Firm B document", async () => {
    const { db, documents } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    const { count } = await repo.documents.deleteById("d-b");
    expect(count).toBe(0);
    expect(documents.some((d) => d.id === "d-b")).toBe(true);
  });

  it("Firm A can delete its own document", async () => {
    const { db, documents } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    const { count } = await repo.documents.deleteById("d-a");
    expect(count).toBe(1);
    expect(documents.some((d) => d.id === "d-a")).toBe(false);
  });

  it("rejects attaching a document to a Firm B matter (no cross-firm connect)", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await expect(
      repo.documents.createForMatter({
        matterId: "m-b",
        uploadedBy: "u-a",
        fileName: "x.pdf",
        fileSize: 1,
        mimeType: "application/pdf",
        storageKey: "k",
      }),
    ).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("allows attaching a document to an owned matter", async () => {
    const { db, documents } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await repo.documents.createForMatter({
      matterId: "m-a",
      uploadedBy: "u-a",
      fileName: "x.pdf",
      fileSize: 1,
      mimeType: "application/pdf",
      storageKey: "k",
    });
    expect(documents.some((d) => d.fileName === "x.pdf")).toBe(true);
  });
});

describe("TenantRepository — KeyDate (parent-scoped)", () => {
  it("Firm A cannot delete a Firm B key date, but can delete its own", async () => {
    const { db, keyDates } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.keyDates.deleteById("k-b")).count).toBe(0);
    expect(keyDates.some((k) => k.id === "k-b")).toBe(true);
    expect((await repo.keyDates.deleteById("k-a")).count).toBe(1);
    expect(keyDates.some((k) => k.id === "k-a")).toBe(false);
  });
});

describe("TenantRepository — scope integrity", () => {
  it("does not expose or filter genuinely global models (e.g. Firm)", () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    // The boundary intentionally offers no firm-scoped accessor for the tenant
    // root itself; global models are handled outside this repository.
    expect((repo as any).firms).toBeUndefined();
    expect((repo as any).firm).toBeUndefined();
  });
});

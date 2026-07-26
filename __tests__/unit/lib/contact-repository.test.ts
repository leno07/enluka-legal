import { describe, it, expect, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";

/* eslint-disable @typescript-eslint/no-explicit-any */

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

/**
 * In-memory contacts + matters honouring firm scoping, so cross-firm boundaries
 * are verified behaviourally (not just by arg inspection).
 */
function makeDb() {
  const contacts: any[] = [
    { id: "c-a", firmId: "firm-a", displayName: "Aldgate", archivedAt: null, type: "PERSON" },
    { id: "c-b", firmId: "firm-b", displayName: "Other", archivedAt: null, type: "PERSON" },
  ];
  const matters: any[] = [
    { id: "m-a", firmId: "firm-a", clientId: null },
    { id: "m-b", firmId: "firm-b", clientId: null },
  ];
  const calls: any[] = [];
  const match = (row: any, where: any = {}) => {
    for (const [k, v] of Object.entries(where)) if (row[k] !== v) return false;
    return true;
  };
  const db = {
    contact: {
      findFirst: (args: any) => {
        calls.push({ model: "contact", op: "findFirst", args });
        return Promise.resolve(contacts.find((c) => match(c, args.where)) ?? null);
      },
      create: (args: any) => {
        const row = { id: "c-new", ...args.data };
        contacts.push(row);
        return Promise.resolve(row);
      },
      updateMany: (args: any) => {
        const hit = contacts.filter((c) => match(c, args.where));
        hit.forEach((c) => Object.assign(c, args.data));
        return Promise.resolve({ count: hit.length });
      },
    },
    matter: {
      updateMany: (args: any) => {
        const hit = matters.filter((m) => match(m, args.where));
        hit.forEach((m) => Object.assign(m, args.data));
        return Promise.resolve({ count: hit.length });
      },
    },
  } as unknown as PrismaClient;
  return { db, contacts, matters, calls };
}

const ctxA: TenantContext = { firmId: "firm-a", userId: "u-a", role: "ADMIN" };

describe("Contact repository — tenant boundaries", () => {
  it("reads own contact; a cross-firm contact reads as not found", async () => {
    const { db } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect(await repo.contacts.findById("c-a")).toMatchObject({ id: "c-a" });
    expect(await repo.contacts.findById("c-b")).toBeNull();
  });

  it("stamps the authenticated firm on create (ignores client firmId)", async () => {
    const { db, contacts } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    await repo.contacts.create({ type: "PERSON", displayName: "New", firmId: "firm-b" } as any);
    expect(contacts.find((c) => c.displayName === "New")?.firmId).toBe("firm-a");
  });

  it("cross-firm update affects zero rows", async () => {
    const { db, contacts } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.contacts.updateById("c-b", { displayName: "hax" })).count).toBe(0);
    expect(contacts.find((c) => c.id === "c-b")?.displayName).toBe("Other");
  });

  it("cross-firm archive affects zero rows", async () => {
    const { db, contacts } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.contacts.archiveById("c-b", new Date())).count).toBe(0);
    expect(contacts.find((c) => c.id === "c-b")?.archivedAt).toBeNull();
  });

  it("same-firm matter linking succeeds", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.linkMatterToContact("m-a", "c-a")).count).toBe(1);
    expect(matters.find((m) => m.id === "m-a")?.clientId).toBe("c-a");
  });

  it("cross-firm contact cannot be linked (no disclosure)", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    // Firm-A matter, Firm-B contact → refused.
    expect((await repo.linkMatterToContact("m-a", "c-b")).count).toBe(0);
    expect(matters.find((m) => m.id === "m-a")?.clientId).toBeNull();
  });

  it("cross-firm matter cannot be linked to an own contact", async () => {
    const { db, matters } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.linkMatterToContact("m-b", "c-a")).count).toBe(0);
    expect(matters.find((m) => m.id === "m-b")?.clientId).toBeNull();
  });
});

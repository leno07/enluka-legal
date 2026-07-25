import { describe, it, expect, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { TenantRepository } from "@/lib/tenant-repository";

/* eslint-disable @typescript-eslint/no-explicit-any */

// Avoid loading the generated Prisma client (default constructor arg).
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

/**
 * In-memory db for the migrated `updateById` mutations. Honours scalar filters
 * (`firmId`, `userId`), one-level `matter: { firmId }` relation filters, and
 * records the `where` each mutation received so we can assert the scope.
 */
function makeDb() {
  const matters: any[] = [
    { id: "m-a", firmId: "firm-a", title: "A" },
    { id: "m-b", firmId: "firm-b", title: "B" },
  ];
  const store: Record<string, any[]> = {
    matter: matters,
    direction: [
      { id: "dir-a", matterId: "m-a", title: "da" },
      { id: "dir-b", matterId: "m-b", title: "db" },
    ],
    keyDate: [
      { id: "kd-a", matterId: "m-a", title: "ka" },
      { id: "kd-b", matterId: "m-b", title: "kb" },
    ],
    bundle: [
      { id: "bn-a", matterId: "m-a", status: "DRAFT" },
      { id: "bn-b", matterId: "m-b", status: "DRAFT" },
    ],
    notification: [
      { id: "nt-a", userId: "u-a", readAt: null },
      { id: "nt-b", userId: "u-b", readAt: null },
    ],
  };
  const calls: Array<{ model: string; where: any }> = [];
  const parentFirmId = (matterId: any) => matters.find((m) => m.id === matterId)?.firmId;

  const matches = (row: any, where: any = {}) => {
    for (const [k, v] of Object.entries(where)) {
      if (k === "matter" && v && typeof v === "object") {
        if ((v as any).firmId !== parentFirmId(row.matterId)) return false;
      } else if (row[k] !== v) {
        return false;
      }
    }
    return true;
  };

  const delegate = (model: string) => ({
    updateMany: (args: any) => {
      calls.push({ model, where: args.where });
      const hit = store[model].filter((r) => matches(r, args.where));
      hit.forEach((r) => Object.assign(r, args.data));
      return Promise.resolve({ count: hit.length });
    },
  });

  const db = {
    matter: delegate("matter"),
    direction: delegate("direction"),
    keyDate: delegate("keyDate"),
    bundle: delegate("bundle"),
    notification: delegate("notification"),
  } as unknown as PrismaClient;

  return { db, store, calls };
}

const ctxA: TenantContext = { firmId: "firm-a", userId: "u-a", role: "ADMIN" };
const lastWhere = (calls: Array<{ where: any }>) => calls[calls.length - 1].where;

describe("migrated firm-scoped updates", () => {
  it("Matter.update: own OK, cross-firm affects zero rows, scope includes firmId", async () => {
    const { db, store, calls } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.matters.updateById("m-a", { title: "A2" })).count).toBe(1);
    expect(store.matter.find((m) => m.id === "m-a").title).toBe("A2");
    expect((await repo.matters.updateById("m-b", { title: "hijack" })).count).toBe(0);
    expect(store.matter.find((m) => m.id === "m-b").title).toBe("B");
    expect(lastWhere(calls)).toMatchObject({ firmId: "firm-a" });
  });

  it("Direction.update: cross-firm affects zero rows (parent scope)", async () => {
    const { db, store, calls } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.directions.updateById("dir-a", { title: "x" })).count).toBe(1);
    expect((await repo.directions.updateById("dir-b", { title: "y" })).count).toBe(0);
    expect(store.direction.find((d) => d.id === "dir-b").title).toBe("db");
    expect(lastWhere(calls).matter).toEqual({ firmId: "firm-a" });
  });

  it("KeyDate.update: cross-firm affects zero rows", async () => {
    const { db, store } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.keyDates.updateById("kd-a", { title: "x" })).count).toBe(1);
    expect((await repo.keyDates.updateById("kd-b", { title: "y" })).count).toBe(0);
    expect(store.keyDate.find((k) => k.id === "kd-b").title).toBe("kb");
  });

  it("Bundle.update: cross-firm affects zero rows", async () => {
    const { db, store } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.bundles.updateById("bn-a", { status: "GENERATING" })).count).toBe(1);
    expect((await repo.bundles.updateById("bn-b", { status: "GENERATING" })).count).toBe(0);
    expect(store.bundle.find((b) => b.id === "bn-b").status).toBe("DRAFT");
  });

  it("Notification.update: scoped by owning user, not cross-user", async () => {
    const { db, store, calls } = makeDb();
    const repo = new TenantRepository(ctxA, db);
    expect((await repo.notifications.updateById("nt-a", { readAt: new Date() })).count).toBe(1);
    expect((await repo.notifications.updateById("nt-b", { readAt: new Date() })).count).toBe(0);
    expect(store.notification.find((n) => n.id === "nt-b").readAt).toBeNull();
    expect(lastWhere(calls)).toMatchObject({ userId: "u-a" });
  });
});

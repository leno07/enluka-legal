import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildWorkQueue } from "@/lib/work-queue/build";
import type { WorkQueueFilters } from "@/lib/work-queue/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

const now = () => new Date("2026-07-25T12:00:00Z");
const ctx: TenantContext = { firmId: "firm-a", userId: "u-a", role: "SOLICITOR" };

const matter = { id: "m1", reference: "MAT-2026-0001", clientName: "Aldgate Holdings" };

function makeDb(data: {
  keyDates?: any[];
  directions?: any[];
  bundles?: any[];
  notifications?: any[];
}) {
  const calls: Record<string, any> = {};
  const delegate = (name: string, rows: any[]) => ({
    findMany: (args: any) => {
      calls[name] = args;
      return Promise.resolve(rows);
    },
  });
  const db = {
    keyDate: delegate("keyDate", data.keyDates ?? []),
    direction: delegate("direction", data.directions ?? []),
    bundle: delegate("bundle", data.bundles ?? []),
    notification: delegate("notification", data.notifications ?? []),
  } as unknown as PrismaClient;
  return { db, calls };
}

const fixtures = {
  keyDates: [
    { id: "kd1", title: "File defence", dueDate: new Date("2026-07-20"), completedAt: null, status: "OVERDUE", keyDateOwnerId: "u-a", matter, keyDateOwner: { firstName: "Ada", lastName: "Counsel" } },
    { id: "kd2", title: "Far future review", dueDate: new Date("2026-12-01"), completedAt: null, status: "ON_TRACK", keyDateOwnerId: "u-other", matter, keyDateOwner: null },
  ],
  directions: [
    { id: "d1", title: "Serve witness statements", description: "x", dueDate: new Date("2026-07-28"), status: "PENDING_REVIEW", matterId: "m1", matter },
  ],
  bundles: [{ id: "b1", title: "Trial bundle", status: "FAILED", matterId: "m1", matter }],
  notifications: [{ id: "n1", title: "Escalation", message: "y", type: "ESCALATION", matterId: null }],
};

const f = (over: Partial<WorkQueueFilters>): WorkQueueFilters => ({
  view: "my-work",
  limit: 50,
  ...over,
});

describe("buildWorkQueue — tenant scoping", () => {
  it("scopes every source to the authenticated firm and user", async () => {
    const { db, calls } = makeDb(fixtures);
    await buildWorkQueue({ db, ctx, now }, f({ view: "my-work" }));
    expect(calls.keyDate.where.matter.firmId).toBe("firm-a");
    expect(calls.direction.where.matter.firmId).toBe("firm-a");
    expect(calls.bundle.where.matter.firmId).toBe("firm-a");
    // Notifications are restricted to the authenticated user, not the firm.
    expect(calls.notification.where.userId).toBe("u-a");
  });
});

describe("buildWorkQueue — view membership & counts", () => {
  it("excludes work that belongs to no supported view", async () => {
    const { db } = makeDb(fixtures);
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "overdue" }));
    const ids = model.items.map((i) => i.id);
    expect(ids).toContain("key-date:kd1");
    expect(ids).not.toContain("key-date:kd2"); // far-future, unowned → no view
    expect(ids).not.toContain("direction:d1"); // due-soon/approval, not overdue
  });

  it("computes per-view counts across all mapped items", async () => {
    const { db } = makeDb(fixtures);
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "my-work" }));
    expect(model.counts.overdue).toBe(1); // kd1
    expect(model.counts.approvals).toBe(1); // d1
    expect(model.counts.exceptions).toBe(2); // kd1 + b1
    expect(model.counts["my-work"]).toBe(2); // kd1 (owned) + n1
  });

  it("prioritises critical/overdue work in the exceptions view", async () => {
    const { db } = makeDb(fixtures);
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "exceptions" }));
    expect(model.items[0].priority).toBe("critical");
  });
});

describe("buildWorkQueue — bounding & shape", () => {
  it("bounds results and reports truncation", async () => {
    const { db } = makeDb(fixtures);
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "exceptions", limit: 1 }));
    expect(model.items).toHaveLength(1);
    expect(model.total).toBe(2);
    expect(model.truncated).toBe(true);
  });

  it("returns only explicitly shaped fields (no raw firm/internal fields)", async () => {
    const { db } = makeDb(fixtures);
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "overdue" }));
    const item = model.items[0];
    expect(item.matterReference).toBe("MAT-2026-0001");
    expect("firmId" in (item as unknown as Record<string, unknown>)).toBe(false);
    expect("passwordHash" in (item as unknown as Record<string, unknown>)).toBe(false);
  });

  it("degrades gracefully if a source query throws", async () => {
    const db = {
      keyDate: { findMany: () => Promise.reject(new Error("db down")) },
      direction: { findMany: () => Promise.resolve([]) },
      bundle: { findMany: () => Promise.resolve([]) },
      notification: { findMany: () => Promise.resolve([]) },
    } as unknown as PrismaClient;
    const model = await buildWorkQueue({ db, ctx, now }, f({ view: "overdue" }));
    expect(model.degradedSources).toContain("key-date");
  });
});

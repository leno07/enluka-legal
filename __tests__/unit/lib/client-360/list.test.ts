import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildClientList, parseClientFilters } from "@/lib/client-360/list";

/* eslint-disable @typescript-eslint/no-explicit-any */

const p = (s: string) => parseClientFilters(new URLSearchParams(s));

describe("parseClientFilters", () => {
  it("defaults to active, no type, bounded limit", () => {
    const f = p("");
    expect(f.status).toBe("active");
    expect(f.type).toBeUndefined();
    expect(f.limit).toBe(50);
  });

  it("validates values and ignores unknown ones", () => {
    expect(p("type=organisation").type).toBe("organisation");
    expect(p("type=alien").type).toBeUndefined();
    expect(p("status=archived").status).toBe("archived");
    expect(p("status=weird").status).toBe("active");
    expect(p("limit=9999").limit).toBe(100);
  });

  it("never reads firmId from params", () => {
    const f = parseClientFilters(new URLSearchParams("firmId=firm-b"));
    expect(JSON.stringify(f)).not.toContain("firm-b");
  });
});

const ctx: TenantContext = { firmId: "firm-a", userId: "u-a", role: "SOLICITOR" };

function makeDb() {
  const calls: Record<string, any> = {};
  const db = {
    contact: {
      findMany: (args: any) => {
        calls.contactFindMany = args;
        return Promise.resolve([
          { id: "c1", type: "PERSON", displayName: "Aldgate", email: "a@x.co", phone: null, archivedAt: null },
        ]);
      },
      count: () => Promise.resolve(1),
    },
    matter: {
      groupBy: (args: any) => {
        (calls.groupBy ??= []).push(args);
        return Promise.resolve([{ clientId: "c1", _count: { _all: 2 }, _max: { updatedAt: new Date() } }]);
      },
      findMany: (args: any) => {
        calls.attention = args;
        return Promise.resolve([{ clientId: "c1" }]);
      },
    },
  } as unknown as PrismaClient;
  return { db, calls };
}

describe("buildClientList", () => {
  it("firm-scopes the contacts query and computes counts without N+1", async () => {
    const { db, calls } = makeDb();
    const model = await buildClientList({ db, ctx }, p("status=active"));
    expect(calls.contactFindMany.where.firmId).toBe("firm-a");
    expect(model.items).toHaveLength(1);
    expect(model.items[0].activeMatters).toBe(2);
    expect(model.items[0].requiringAttention).toBe(1);
  });

  it("applies the active filter as archivedAt = null", async () => {
    const { db, calls } = makeDb();
    await buildClientList({ db, ctx }, p("status=active"));
    expect(calls.contactFindMany.where.archivedAt).toBeNull();
  });
});

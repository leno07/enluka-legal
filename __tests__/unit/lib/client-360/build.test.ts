import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildClient360 } from "@/lib/client-360/build";

/* eslint-disable @typescript-eslint/no-explicit-any */

const now = () => new Date("2026-07-25T12:00:00Z");

const contactRow = {
  id: "c1",
  firmId: "firm-a",
  type: "PERSON",
  displayName: "Aldgate Holdings",
  email: null,
  phone: null,
  address: null,
  archivedAt: null,
};

function makeDb(contact: any, over: { matters?: any[] } = {}) {
  const calls: Record<string, any> = {};
  const db = {
    contact: {
      findFirst: (args: any) => {
        calls.contact = args;
        return Promise.resolve(
          contact && args.where.firmId === contact.firmId && args.where.id === contact.id
            ? contact
            : null,
        );
      },
    },
    matter: {
      findMany: (args: any) => {
        calls.matter = args;
        return Promise.resolve(over.matters ?? []);
      },
      count: () => Promise.resolve(0),
    },
    bundle: { findMany: () => Promise.resolve([]) },
    keyDate: { findMany: () => Promise.resolve([]) },
    direction: { findMany: () => Promise.resolve([]) },
    document: { findMany: () => Promise.resolve([]), count: () => Promise.resolve(0) },
    documentRetention: { count: () => Promise.resolve(0) },
  } as unknown as PrismaClient;
  return { db, calls };
}

const ctx = (firmId = "firm-a"): TenantContext => ({ firmId, userId: "u-a", role: "SOLICITOR" });

describe("buildClient360", () => {
  it("scopes the contact query to the authenticated firm", async () => {
    const { db, calls } = makeDb(contactRow);
    await buildClient360({ db, ctx: ctx(), now }, "c1");
    expect(calls.contact.where.firmId).toBe("firm-a");
  });

  it("returns null for a cross-firm contact (safe 404)", async () => {
    const { db } = makeDb(contactRow);
    expect(await buildClient360({ db, ctx: ctx("firm-b"), now }, "c1")).toBeNull();
  });

  it("firm-scopes and bounds the matters query", async () => {
    const { db, calls } = makeDb(contactRow);
    await buildClient360({ db, ctx: ctx(), now }, "c1");
    expect(calls.matter.where.firmId).toBe("firm-a");
    expect(calls.matter.where.clientId).toBe("c1");
    expect(calls.matter.take).toBeLessThanOrEqual(50);
  });

  it("uses explicit missing-data flags rather than fabricated values", async () => {
    const { db } = makeDb(contactRow);
    const model = await buildClient360({ db, ctx: ctx(), now }, "c1");
    expect(model!.contactQuality.missingEmail).toBe(true);
    expect(model!.contactQuality.missingPhone).toBe(true);
    expect(model!.client.email).toBeUndefined();
  });

  it("never exposes consent, AML or sentiment fields", async () => {
    const { db } = makeDb(contactRow);
    const model = await buildClient360({ db, ctx: ctx(), now }, "c1");
    const serialised = JSON.stringify(model);
    expect(serialised.toLowerCase()).not.toContain("consent");
    expect(serialised.toLowerCase()).not.toContain("aml");
    expect(serialised.toLowerCase()).not.toContain("sentiment");
    expect(serialised.toLowerCase()).not.toContain("vulnerab");
  });
});

import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import {
  getRetention,
  updateRetention,
  applyLegalHold,
  releaseLegalHold,
  isDocumentOnHold,
  assertDocumentDeletable,
  LegalHoldError,
} from "@/lib/document-lifecycle/retention";
import type { Role } from "@prisma/client";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ctx = (role: Role = "SOLICITOR", firmId = "firm-a"): TenantContext => ({ firmId, userId: "u-a", role });

function makeDb(opts: { ownedFirm?: string; retentionRow?: any; onHold?: boolean } = {}) {
  const ownedFirm = opts.ownedFirm ?? "firm-a";
  const calls: any = {};
  const db: any = {
    document: {
      findFirst: (args: any) =>
        Promise.resolve(args.where.matter.firmId === ownedFirm ? { id: "d1" } : null),
    },
    documentRetention: {
      findFirst: (args: any) => {
        calls.findFirst = args;
        if (args.where.legalHold === true) return Promise.resolve(opts.onHold ? { id: "r1" } : null);
        return Promise.resolve(opts.retentionRow ?? null);
      },
      upsert: (args: any) => { calls.upsert = args; return Promise.resolve({}); },
      updateMany: (args: any) => { calls.updateMany = args; return Promise.resolve({ count: opts.onHold ? 1 : 0 }); },
    },
  };
  return { db: db as PrismaClient, calls };
}

describe("getRetention", () => {
  it("returns a policy-missing default when no record exists", async () => {
    const { db } = makeDb();
    const vm = await getRetention({ db, ctx: ctx() }, "d1");
    expect(vm!.policyMissing).toBe(true);
    expect(vm!.legalHold).toBe(false);
    expect(vm!.disposition).toBe("REVIEW");
    expect(vm!.destructionAutomated).toBe(false);
    expect(vm!.canEditRetention).toBe(true); // SOLICITOR
    expect(vm!.canManageLegalHold).toBe(false); // needs SUPERVISOR+
  });

  it("exposes hold detail and elevated capability for a supervisor", async () => {
    const { db } = makeDb({
      retentionRow: {
        classification: "Client file",
        reviewAt: new Date("2027-01-01"),
        disposition: "RETAIN",
        reviewNote: null,
        legalHold: true,
        legalHoldReason: "Litigation",
        legalHoldSetAt: new Date(),
        legalHoldSetBy: { firstName: "Sam", lastName: "Super" },
      },
    });
    const vm = await getRetention({ db, ctx: ctx("SUPERVISOR") }, "d1");
    expect(vm!.legalHold).toBe(true);
    expect(vm!.legalHoldReason).toBe("Litigation");
    expect(vm!.canManageLegalHold).toBe(true);
  });

  it("returns null cross-firm (safe 404)", async () => {
    const { db } = makeDb();
    expect(await getRetention({ db, ctx: ctx("SOLICITOR", "firm-b") }, "d1")).toBeNull();
  });
});

describe("updateRetention", () => {
  it("never changes legal-hold state", async () => {
    const { db, calls } = makeDb();
    await updateRetention({ db, ctx: ctx() }, "d1", {
      classification: "X", disposition: "DESTROY", reviewAt: null, reviewNote: null,
    });
    expect("legalHold" in calls.upsert.update).toBe(false);
    expect("legalHold" in calls.upsert.create).toBe(false);
    // A DESTROY disposition is metadata only — no delete happens here.
    expect(calls.upsert.update.disposition).toBe("DESTROY");
  });
});

describe("legal hold", () => {
  it("applyLegalHold records reason + actor", async () => {
    const { db, calls } = makeDb();
    await applyLegalHold({ db, ctx: ctx("SUPERVISOR") }, "d1", "Anticipated litigation");
    expect(calls.upsert.update.legalHold).toBe(true);
    expect(calls.upsert.update.legalHoldReason).toBe("Anticipated litigation");
    expect(calls.upsert.update.legalHoldSetById).toBe("u-a");
  });

  it("releaseLegalHold only affects an active hold", async () => {
    const { db, calls } = makeDb({ onHold: true });
    const ok = await releaseLegalHold({ db, ctx: ctx("SUPERVISOR") }, "d1", "Matter closed");
    expect(ok).toBe(true);
    expect(calls.updateMany.where.legalHold).toBe(true);
    expect(calls.updateMany.data.legalHold).toBe(false);
  });
});

describe("deletion gate", () => {
  it("isDocumentOnHold reflects an active hold", async () => {
    expect(await isDocumentOnHold({ db: makeDb({ onHold: true }).db, ctx: ctx() }, "d1")).toBe(true);
    expect(await isDocumentOnHold({ db: makeDb({ onHold: false }).db, ctx: ctx() }, "d1")).toBe(false);
  });

  it("assertDocumentDeletable throws when on hold (blocks logical AND physical destruction)", async () => {
    const { db } = makeDb({ onHold: true });
    await expect(assertDocumentDeletable({ db, ctx: ctx() }, "d1")).rejects.toBeInstanceOf(LegalHoldError);
  });

  it("assertDocumentDeletable resolves when not on hold", async () => {
    const { db } = makeDb({ onHold: false });
    await expect(assertDocumentDeletable({ db, ctx: ctx() }, "d1")).resolves.toBeUndefined();
  });
});

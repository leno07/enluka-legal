import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { Role } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildMatterCommandCentre } from "@/lib/matter-command-centre/build";

/* eslint-disable @typescript-eslint/no-explicit-any */

const now = () => new Date("2026-07-25T12:00:00Z");

const matterRow = {
  id: "m1",
  firmId: "firm-a",
  reference: "MAT-2026-0001",
  title: "Aldgate Holdings v Renforth",
  clientName: "Aldgate Holdings",
  status: "ACTIVE",
  court: "High Court",
  caseNumber: "HC-2026-1",
  judge: "HHJ Smith",
  ownerId: "u-a",
  createdAt: new Date("2026-01-10"),
  owner: { firstName: "Ada", lastName: "Counsel" },
};

function makeDb(matter: any) {
  const calls: Record<string, any> = {};
  const db = {
    matter: {
      findFirst: (args: any) => {
        calls.matter = args;
        // Honour the firm filter: return the row only if the firm matches.
        if (matter && args.where.firmId === matter.firmId && args.where.id === matter.id) {
          return Promise.resolve(matter);
        }
        return Promise.resolve(null);
      },
    },
    direction: {
      findMany: (args: any) => {
        calls.direction = args;
        return Promise.resolve([
          { id: "d1", title: "Serve statements", description: "x", dueDate: new Date("2026-07-28"), status: "DRAFT", matterId: "m1", createdAt: new Date("2026-06-01") },
        ]);
      },
    },
    keyDate: {
      findMany: () =>
        Promise.resolve([
          { id: "k1", title: "File defence", dueDate: new Date("2026-07-20"), completedAt: null, status: "OVERDUE", matterId: "m1", createdAt: new Date("2026-06-02") },
        ]),
    },
    document: {
      findMany: () =>
        Promise.resolve([{ id: "doc1", fileName: "witness.pdf", category: "WITNESS_STATEMENT", createdAt: new Date("2026-07-01"), versions: [], retention: null }]),
    },
    bundle: {
      findMany: () =>
        Promise.resolve([{ id: "b1", title: "Trial bundle", status: "FAILED", matterId: "m1", generatedAt: null, updatedAt: new Date("2026-07-10") }]),
    },
    documentRetention: { count: (args: any) => { calls.documentRetention = args; return Promise.resolve(0); } },
    documentShare: { count: (args: any) => { calls.documentShare = args; return Promise.resolve(0); } },
  } as unknown as PrismaClient;
  return { db, calls };
}

const ctx = (role: Role, firmId = "firm-a"): TenantContext => ({
  firmId,
  userId: "u-a",
  role,
});

describe("buildMatterCommandCentre — tenant scoping", () => {
  it("scopes the matter query to the authenticated firm", async () => {
    const { db, calls } = makeDb(matterRow);
    await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    expect(calls.matter.where.firmId).toBe("firm-a");
    expect(calls.matter.where.id).toBe("m1");
  });

  it("returns null for a cross-firm matter (safe 404, no disclosure)", async () => {
    const { db } = makeDb(matterRow);
    const model = await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR", "firm-b"), now }, "m1");
    expect(model).toBeNull();
  });

  it("bounds related queries", async () => {
    const { db, calls } = makeDb(matterRow);
    await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    expect(calls.direction.take).toBeLessThanOrEqual(25);
  });
});

describe("buildMatterCommandCentre — permissions & derivation", () => {
  it("exposes financial visibility only to permitted roles", async () => {
    const { db } = makeDb(matterRow);
    const solicitor = await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    const paralegal = await buildMatterCommandCentre({ db, ctx: ctx("PARALEGAL"), now }, "m1");
    expect(solicitor?.canViewFinancials).toBe(true);
    expect(paralegal?.canViewFinancials).toBe(false);
    // No fabricated financial figures in this milestone.
    expect(solicitor?.financialsAvailable).toBe(false);
    expect(solicitor?.pulse.canViewFinancials).toBe(false);
  });

  it("derives risks from supported facts (overdue key date, failed bundle, unconfirmed direction)", async () => {
    const { db } = makeDb(matterRow);
    const model = await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    const labels = model!.risks.map((r) => r.label).join(" | ");
    expect(labels).toContain("overdue");
    expect(labels).toContain("failed to generate");
    expect(labels).toContain("awaiting confirmation");
  });

  it("returns explicitly shaped header without raw firm/owner id fields", async () => {
    const { db } = makeDb(matterRow);
    const model = await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    expect(model!.header.reference).toBe("MAT-2026-0001");
    expect(model!.header.responsibleOwner).toBe("Ada Counsel");
    expect("firmId" in (model!.header as unknown as Record<string, unknown>)).toBe(false);
    expect("ownerId" in (model!.header as unknown as Record<string, unknown>)).toBe(false);
  });

  it("provides bounded chronology and a next-deadline pulse value", async () => {
    const { db } = makeDb(matterRow);
    const model = await buildMatterCommandCentre({ db, ctx: ctx("SOLICITOR"), now }, "m1");
    expect(model!.chronology.length).toBeGreaterThan(0);
    expect(model!.chronology.length).toBeLessThanOrEqual(15);
    expect(model!.pulse.unresolvedApprovals).toBe(0); // no PENDING_REVIEW in fixture
  });
});

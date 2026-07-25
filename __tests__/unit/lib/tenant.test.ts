import { describe, it, expect, vi } from "vitest";

/**
 * Tenant-scoping unit tests.
 *
 * `tenantPrisma(firmId)` returns `prisma.$extends({ query: { $allOperations } })`.
 * We mock `@/lib/prisma` so `$extends` captures the real extension callback and
 * exposes a fake delegate client. Each delegate method invokes the REAL callback
 * from `src/lib/tenant.ts` with a `query` spy that returns the (possibly mutated)
 * args — so we assert exactly what the scoping logic injects, with no database.
 *
 * The delegate/model names mirror Prisma's real call shapes: `db.matter.findMany(...)`
 * with a capitalised `model` ("Matter") passed to the extension.
 */
const OPS = [
  "findMany",
  "findFirst",
  "findFirstOrThrow",
  "findUnique",
  "findUniqueOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "create",
  "createMany",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
] as const;

const DELEGATES = [
  "matter",
  "escalationPolicy",
  "auditLog",
  "user",
  "document",
] as const;

const modelName = (delegate: string) =>
  delegate.charAt(0).toUpperCase() + delegate.slice(1);

vi.mock("@/lib/prisma", () => ({
  prisma: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    $extends(cfg: any) {
      const handler = cfg.query.$allOperations;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const client: any = {};
      for (const delegate of DELEGATES) {
        client[delegate] = {};
        for (const op of OPS) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          client[delegate][op] = (args: any = {}) =>
            handler({
              model: modelName(delegate),
              operation: op,
              args,
              // The innermost query simply echoes the args it was handed.
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              query: (a: any) => a,
            });
        }
      }
      return client;
    },
  },
}));

import { tenantPrisma } from "@/lib/tenant";

// The runtime mock above replaces Prisma with an arg-echoing client, so each
// delegate method returns the (mutated) args rather than a real query result.
// Cast away the genuine — and here unused — Prisma types to assert on the
// injected tenant scope. This cast is confined to the test harness.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EchoClient = Record<string, Record<string, (args?: any) => any>>;
const scoped = (firmId: string) => tenantPrisma(firmId) as unknown as EchoClient;

describe("tenantPrisma — reads on tenant-owned models", () => {
  it("injects the authenticated firmId even when no where is supplied (fails closed)", () => {
    const db = scoped("firm-a");
    const args = db.matter.findMany();
    expect(args.where).toEqual({ firmId: "firm-a" });
  });

  it("merges firmId with an existing where clause", () => {
    const db = scoped("firm-a");
    const args = db.matter.findFirst({ where: { status: "ACTIVE" } });
    expect(args.where.status).toBe("ACTIVE");
    expect(args.where.firmId).toBe("firm-a");
  });

  it("scopes count / aggregate / groupBy too", () => {
    const db = scoped("firm-a");
    expect(db.matter.count({ where: {} }).where.firmId).toBe("firm-a");
    expect(db.matter.aggregate({ where: {} }).where.firmId).toBe("firm-a");
    expect(db.matter.groupBy({ where: {} }).where.firmId).toBe("firm-a");
  });
});

describe("tenantPrisma — cross-tenant defence", () => {
  it("a client-supplied firmId cannot override the authenticated tenant", () => {
    const db = scoped("firm-a");
    // Attacker passes another firm's id; the helper must win.
    const args = db.matter.findFirst({ where: { firmId: "firm-b", id: "x" } });
    expect(args.where.firmId).toBe("firm-a");
  });

  it("a Firm A context cannot update a Firm B record", () => {
    const db = scoped("firm-a");
    const args = db.matter.update({
      where: { id: "matter-owned-by-b", firmId: "firm-b" },
      data: { title: "hijack" },
    });
    // The where is re-scoped to firm-a, so the update can never match firm-b rows.
    expect(args.where.firmId).toBe("firm-a");
  });

  it("a Firm A context cannot delete a Firm B record", () => {
    const db = scoped("firm-a");
    const args = db.matter.delete({ where: { id: "x", firmId: "firm-b" } });
    expect(args.where.firmId).toBe("firm-a");
  });
});

describe("tenantPrisma — writes on tenant-owned models", () => {
  it("stamps firmId on create", () => {
    const db = scoped("firm-a");
    const args = db.matter.create({ data: { title: "New matter" } });
    expect(args.data.firmId).toBe("firm-a");
  });

  it("stamps firmId on every row of createMany", () => {
    const db = scoped("firm-a");
    const args = db.matter.createMany({ data: [{ title: "a" }, { title: "b" }] });
    expect(args.data.every((d: { firmId: string }) => d.firmId === "firm-a")).toBe(true);
  });

  it("overrides a client-supplied firmId on create", () => {
    const db = scoped("firm-a");
    const args = db.matter.create({ data: { title: "x", firmId: "firm-b" } });
    expect(args.data.firmId).toBe("firm-a");
  });
});

describe("tenantPrisma — coverage of the model set", () => {
  it("also scopes EscalationPolicy and AuditLog", () => {
    const db = scoped("firm-a");
    expect(db.escalationPolicy.findMany({ where: {} }).where.firmId).toBe("firm-a");
    expect(db.auditLog.findMany({ where: {} }).where.firmId).toBe("firm-a");
  });

  /**
   * KNOWN GAP (tracked for Milestone 1B / risk S1): the extension only guards
   * Matter, EscalationPolicy and AuditLog. Other tenant-owned models (User,
   * Document, Direction, Bundle, ...) are NOT auto-scoped and rely on manual
   * `firmId` filtering in each route. This test documents the current, unsafe
   * default so a regression (or a future fix) is visible.
   */
  it("does NOT auto-scope models outside the covered set (documents the gap)", () => {
    const db = scoped("firm-a");
    const userArgs = db.user.findMany({ where: { email: "x@y.z" } });
    const docArgs = db.document.findMany({ where: {} });
    expect(userArgs.where.firmId).toBeUndefined();
    expect(docArgs.where.firmId).toBeUndefined();
  });
});

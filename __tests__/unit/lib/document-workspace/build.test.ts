import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildDocumentWorkspace } from "@/lib/document-workspace/build";
import type { DocumentWorkspaceFilters } from "@/lib/document-workspace/types";

/* eslint-disable @typescript-eslint/no-explicit-any */

const now = () => new Date("2026-07-25T12:00:00Z");

const docRow = {
  id: "d1",
  fileName: "witness-statement.pdf",
  mimeType: "application/pdf",
  fileSize: 2048,
  category: "WITNESS_STATEMENT",
  createdAt: new Date("2026-07-24"),
  updatedAt: new Date("2026-07-24"),
  uploader: { firstName: "Ada", lastName: "Counsel" },
  matter: { id: "m1", reference: "MAT-2026-0001", title: "Aldgate", clientName: "Aldgate Holdings", client: null },
};

function makeDb(over: { docs?: any[]; count?: number } = {}) {
  const calls: Record<string, any> = {};
  const db = {
    document: {
      findMany: (args: any) => {
        calls.docFindMany = args;
        return Promise.resolve(over.docs ?? [docRow]);
      },
      count: (args: any) => {
        calls.docCount = args;
        return Promise.resolve(over.count ?? 1);
      },
    },
    bundle: {
      count: () => Promise.resolve(0),
      findMany: (args: any) => {
        calls.bundleFindMany = args;
        return Promise.resolve([]);
      },
    },
  } as unknown as PrismaClient;
  return { db, calls };
}

const ctx = (role: any = "SOLICITOR"): TenantContext => ({ firmId: "firm-a", userId: "u-a", role });
const f = (over: Partial<DocumentWorkspaceFilters> = {}): DocumentWorkspaceFilters => ({
  page: 1,
  pageSize: 25,
  ...over,
});

describe("buildDocumentWorkspace — tenant scoping", () => {
  it("firm-scopes documents via matter.firmId", async () => {
    const { db, calls } = makeDb();
    await buildDocumentWorkspace({ db, ctx: ctx(), now }, f());
    expect(calls.docFindMany.where.matter.firmId).toBe("firm-a");
    expect(calls.docCount.where.matter.firmId).toBe("firm-a");
  });

  it("applies an optional matter filter", async () => {
    const { db, calls } = makeDb();
    await buildDocumentWorkspace({ db, ctx: ctx(), now }, f({ matterId: "m1" }));
    expect(calls.docFindMany.where.matterId).toBe("m1");
  });
});

describe("buildDocumentWorkspace — DTO safety", () => {
  it("never selects or returns storageKey/bucket/hash", async () => {
    const { db, calls } = makeDb();
    const model = await buildDocumentWorkspace({ db, ctx: ctx(), now }, f());
    const select = calls.docFindMany.select;
    expect(select.storageKey).toBeUndefined();
    expect(select.bucket).toBeUndefined();
    expect(select.hash).toBeUndefined();
    const serialised = JSON.stringify(model);
    expect(serialised).not.toContain("storageKey");
    expect(serialised).not.toContain("firm-a/"); // no key path
  });

  it("prefers the linked contact name and derives capabilities/preview", async () => {
    const withClient = [{ ...docRow, matter: { ...docRow.matter, client: { displayName: "Aldgate Holdings Ltd" } } }];
    const { db } = makeDb({ docs: withClient });
    const model = await buildDocumentWorkspace({ db, ctx: ctx("SOLICITOR"), now }, f());
    expect(model.documents[0].matter.clientDisplayName).toBe("Aldgate Holdings Ltd");
    expect(model.documents[0].canPreview).toBe(true); // PDF + can download
    expect(model.documents[0].canDelete).toBe(true); // solicitor
  });

  it("hides delete capability for a paralegal", async () => {
    const { db } = makeDb();
    const model = await buildDocumentWorkspace({ db, ctx: ctx("PARALEGAL"), now }, f());
    expect(model.documents[0].canDelete).toBe(false);
  });
});

describe("buildDocumentWorkspace — pagination", () => {
  it("bounds page size and computes total pages", async () => {
    const { db, calls } = makeDb({ count: 60 });
    const model = await buildDocumentWorkspace({ db, ctx: ctx(), now }, f({ page: 2, pageSize: 25 }));
    expect(calls.docFindMany.take).toBe(25);
    expect(calls.docFindMany.skip).toBe(25);
    expect(model.pagination.totalPages).toBe(3);
    expect(model.pagination.total).toBe(60);
  });
});

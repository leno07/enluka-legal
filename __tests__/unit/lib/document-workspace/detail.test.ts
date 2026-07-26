import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { buildDocumentDetail, resolveDocumentForDownload } from "@/lib/document-workspace/detail";

/* eslint-disable @typescript-eslint/no-explicit-any */

const docRow = {
  id: "d1",
  firmId: "firm-a",
  fileName: "witness.pdf",
  mimeType: "application/pdf",
  fileSize: 1024,
  category: "WITNESS_STATEMENT",
  description: null,
  createdAt: new Date("2026-07-01"),
  updatedAt: new Date("2026-07-01"),
  storageKey: "firm-a/m1/123-doc.pdf",
  bucket: "documents",
  uploader: { firstName: "Ada", lastName: "Counsel" },
  matter: { id: "m1", reference: "MAT-1", title: "Aldgate", clientName: "Aldgate", client: null },
  bundleDocuments: [{ bundle: { id: "b1", title: "Trial bundle", status: "READY" } }],
};

function makeDb(firmMatches = true) {
  const calls: Record<string, any> = {};
  const db = {
    document: {
      findFirst: (args: any) => {
        calls.findFirst = args;
        return Promise.resolve(firmMatches && args.where.matter.firmId === "firm-a" ? docRow : null);
      },
    },
  } as unknown as PrismaClient;
  return { db, calls };
}

const ctx = (firmId = "firm-a"): TenantContext => ({ firmId, userId: "u-a", role: "SOLICITOR" });

describe("buildDocumentDetail", () => {
  it("firm-scopes and returns bundle membership without storage fields", async () => {
    const { db, calls } = makeDb();
    const model = await buildDocumentDetail({ db, ctx: ctx() }, "d1");
    expect(calls.findFirst.where.matter.firmId).toBe("firm-a");
    expect(calls.findFirst.select.storageKey).toBeUndefined();
    expect(model!.bundleMembership[0].bundleTitle).toBe("Trial bundle");
    expect(JSON.stringify(model)).not.toContain("storageKey");
  });

  it("returns null for a cross-firm document (safe 404)", async () => {
    const { db } = makeDb();
    expect(await buildDocumentDetail({ db, ctx: ctx("firm-b") }, "d1")).toBeNull();
  });
});

describe("resolveDocumentForDownload (server-only)", () => {
  it("returns the storage key ONLY for a firm-owned document", async () => {
    const { db } = makeDb();
    const resolved = await resolveDocumentForDownload({ db, ctx: ctx() }, "d1");
    expect(resolved?.storageKey).toBe("firm-a/m1/123-doc.pdf");
  });

  it("returns null for a cross-firm id", async () => {
    const { db } = makeDb();
    expect(await resolveDocumentForDownload({ db, ctx: ctx("firm-b") }, "d1")).toBeNull();
  });
});

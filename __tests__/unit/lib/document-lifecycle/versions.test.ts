import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import {
  listVersions,
  createVersionUploadIntent,
  restoreVersion,
  resolveVersionForDownload,
  scanVersion,
} from "@/lib/document-lifecycle/versions";
import type { MalwareScanner } from "@/lib/document-lifecycle/malware-scan";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ctx = (firmId = "firm-a"): TenantContext => ({ firmId, userId: "u-a", role: "SOLICITOR" });

/** Builds a mock Prisma with configurable behaviour + a record of calls. */
function makeDb(opts: {
  ownedFirm?: string;
  maxVersion?: number;
  createBehaviour?: "ok" | "p2002-once";
  versions?: any[];
  targetVersion?: any;
} = {}) {
  const ownedFirm = opts.ownedFirm ?? "firm-a";
  const calls: any = { creates: [], updates: [], updateMany: [], docUpdates: [] };
  let p2002Fired = false;
  let maxVersion = opts.maxVersion ?? 1;

  const db: any = {
    document: {
      findFirst: (args: any) =>
        Promise.resolve(args.where.matter.firmId === ownedFirm ? { id: "d1", matterId: "m1" } : null),
      update: (args: any) => {
        calls.docUpdates.push(args);
        return Promise.resolve({});
      },
    },
    documentVersion: {
      findMany: () => Promise.resolve(opts.versions ?? []),
      aggregate: () => Promise.resolve({ _max: { versionNumber: maxVersion } }),
      create: (args: any) => {
        if (opts.createBehaviour === "p2002-once" && !p2002Fired) {
          p2002Fired = true;
          maxVersion += 1; // a concurrent writer took our number
          const err: any = new Error("unique"); err.code = "P2002";
          return Promise.reject(err);
        }
        calls.creates.push(args);
        return Promise.resolve({
          id: "v-new",
          versionNumber: args.data.versionNumber,
          storageKey: args.data.storageKey,
          bucket: args.data.bucket,
          mimeType: args.data.mimeType,
        });
      },
      findFirst: () => Promise.resolve(opts.targetVersion ?? null),
      update: (args: any) => { calls.updates.push(args); return Promise.resolve({}); },
      updateMany: (args: any) => { calls.updateMany.push(args); return Promise.resolve({ count: 1 }); },
    },
    $transaction: (fn: any) => fn(db),
  };
  return { db: db as PrismaClient, calls };
}

describe("listVersions", () => {
  it("firm-scopes and never exposes storage keys", async () => {
    const { db } = makeDb({
      versions: [
        { id: "v1", versionNumber: 2, originalFileName: "b.pdf", mimeType: "application/pdf", sizeBytes: 10, status: "ACTIVE", note: null, createdAt: new Date(), uploadedBy: { firstName: "Ada", lastName: "C" } },
        { id: "v0", versionNumber: 1, originalFileName: "a.pdf", mimeType: "application/pdf", sizeBytes: 10, status: "SUPERSEDED", note: null, createdAt: new Date(), uploadedBy: null },
      ],
    });
    const model = await listVersions({ db, ctx: ctx() }, "d1");
    expect(model!.currentVersionNumber).toBe(2);
    expect(model!.versions[0].isCurrent).toBe(true);
    expect(model!.versions[1].canRestore).toBe(true); // superseded → restorable
    expect(JSON.stringify(model)).not.toContain("storageKey");
  });

  it("returns null for a cross-firm document (safe 404)", async () => {
    const { db } = makeDb();
    expect(await listVersions({ db, ctx: ctx("firm-b") }, "d1")).toBeNull();
  });
});

describe("createVersionUploadIntent", () => {
  it("assigns the next version number server-side and generates a key", async () => {
    const { db, calls } = makeDb({ maxVersion: 3 });
    const intent = await createVersionUploadIntent(
      { db, ctx: ctx(), now: () => 999 },
      "d1",
      { fileName: "new.pdf", mimeType: "application/pdf", fileSize: 5 },
      "documents",
    );
    expect(intent!.versionNumber).toBe(4);
    expect(calls.creates[0].data.status).toBe("QUARANTINED");
    expect(intent!.storageKey).toContain("firm-a/m1/d1/v4-999");
  });

  it("retries on a unique-number race and does not create duplicates", async () => {
    const { db, calls } = makeDb({ maxVersion: 1, createBehaviour: "p2002-once" });
    const intent = await createVersionUploadIntent(
      { db, ctx: ctx(), now: () => 1 },
      "d1",
      { fileName: "n.pdf", mimeType: "application/pdf", fileSize: 5 },
      "documents",
    );
    // First attempt raced (number 2), retry succeeded with number 3.
    expect(intent!.versionNumber).toBe(3);
    expect(calls.creates).toHaveLength(1);
  });

  it("returns null for a cross-firm document", async () => {
    const { db } = makeDb();
    const intent = await createVersionUploadIntent(
      { db, ctx: ctx("firm-b") },
      "d1",
      { fileName: "n.pdf", mimeType: "application/pdf", fileSize: 5 },
      "documents",
    );
    expect(intent).toBeNull();
  });
});

describe("restoreVersion", () => {
  it("creates a NEW current version and preserves history (never erases)", async () => {
    const { db, calls } = makeDb({
      maxVersion: 3,
      targetVersion: {
        storageKey: "firm-a/m1/d1/v1-1.pdf",
        bucket: "documents",
        originalFileName: "a.pdf",
        mimeType: "application/pdf",
        sizeBytes: 10,
        checksum: "h1",
        versionNumber: 1,
      },
    });
    const res = await restoreVersion({ db, ctx: ctx() }, "d1", 1);
    expect(res!.newVersionNumber).toBe(4);
    // A new ACTIVE version is created; nothing is deleted.
    expect(calls.creates[0].data.status).toBe("ACTIVE");
    expect(calls.creates[0].data.note).toContain("Restored from v1");
    // The prior ACTIVE version is only superseded, not removed.
    expect(calls.updateMany[0].data.status).toBe("SUPERSEDED");
    // The logical document is repointed at the restored object.
    expect(calls.docUpdates[0].data.storageKey).toBe("firm-a/m1/d1/v1-1.pdf");
  });

  it("returns null when the target version is not found", async () => {
    const { db } = makeDb({ targetVersion: null });
    expect(await restoreVersion({ db, ctx: ctx() }, "d1", 9)).toBeNull();
  });
});

describe("resolveVersionForDownload (server-only)", () => {
  it("returns the storage key only for a firm-owned version", async () => {
    const { db } = makeDb({
      targetVersion: { storageKey: "k", bucket: "documents", originalFileName: "a.pdf", mimeType: "application/pdf" },
    });
    const r = await resolveVersionForDownload({ db, ctx: ctx() }, "d1", "v1");
    expect(r?.storageKey).toBe("k");
  });

  it("returns null when not found", async () => {
    const { db } = makeDb({ targetVersion: null });
    expect(await resolveVersionForDownload({ db, ctx: ctx() }, "d1", "v1")).toBeNull();
  });
});

describe("scanVersion", () => {
  const infectedScanner: MalwareScanner = {
    name: "test",
    scan: async () => ({ status: "infected", providerReference: "Eicar-Test", scannedAt: "2026-07-26T00:00:00.000Z" }),
  };

  it("persists the scan outcome (fail-closed for infected) and records a reference", async () => {
    const { db, calls } = makeDb({
      targetVersion: { storageKey: "k", bucket: "documents", sizeBytes: 10 },
    });
    const status = await scanVersion(
      { db, ctx: ctx() },
      "d1",
      "v1",
      infectedScanner,
      async () => Buffer.from("x"),
    );
    expect(status).toBe("INFECTED");
    expect(calls.updates[0].data.scanStatus).toBe("INFECTED");
    expect(calls.updates[0].data.scanReference).toBe("Eicar-Test");
  });

  it("returns null for a cross-firm/missing version", async () => {
    const { db } = makeDb({ targetVersion: null });
    expect(await scanVersion({ db, ctx: ctx() }, "d1", "v1", infectedScanner, async () => Buffer.from("x"))).toBeNull();
  });
});

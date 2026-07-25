import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import {
  requestBundleGeneration,
  processBundleGeneration,
  parseBundleJobPayload,
  type BundleStorage,
  type BundlePdfBuilder,
} from "@/lib/bundle-service";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ctxA: TenantContext = { firmId: "firm-a", userId: "u-a", role: "SOLICITOR" };

interface FakeDbOpts {
  bundleStatus?: string;
  bundleFirmId?: string;
  documents?: Array<{ fileName: string }>;
  txOutboxThrows?: boolean;
}

function makeDb(opts: FakeDbOpts = {}) {
  const documents = (opts.documents ?? [{ fileName: "TOP-SECRET.pdf" }]).map(
    (d, i) => ({
      position: i,
      document: { bucket: "documents", storageKey: `k${i}`, fileName: d.fileName },
    }),
  );
  const bundles: any[] = [
    {
      id: "b1",
      matterId: "m1",
      firmId: opts.bundleFirmId ?? "firm-a",
      status: opts.bundleStatus ?? "GENERATING",
      storageKey: null,
      totalPages: null,
      errorMessage: null,
      documents,
    },
  ];
  const processed = new Set<string>();
  const outbox: any[] = [];
  const pkey = (c: string, e: string) => `${c}::${e}`;

  const bundleMatches = (b: any, where: any) => {
    if (where.id && b.id !== where.id) return false;
    if (where.matter?.firmId && b.firmId !== where.matter.firmId) return false;
    return true;
  };

  const txOps = () => ({
    processedEvent: {
      create: (args: any) => {
        const k = pkey(args.data.consumer, args.data.eventId);
        if (processed.has(k)) {
          const err: any = new Error("uniq");
          err.code = "P2002";
          throw err;
        }
        processed.add(k);
        return Promise.resolve({});
      },
    },
    bundle: {
      updateMany: (args: any) => {
        const hit = bundles.filter((b) => bundleMatches(b, args.where));
        hit.forEach((b) => Object.assign(b, args.data));
        return Promise.resolve({ count: hit.length });
      },
    },
    outboxEvent: {
      create: (args: any) => {
        if (opts.txOutboxThrows) throw new Error("outbox write failed");
        outbox.push(args.data);
        return Promise.resolve({ id: `evt-${outbox.length}` });
      },
    },
  });

  const db = {
    processedEvent: {
      findUnique: (args: any) => {
        const { consumer, eventId } = args.where.consumer_eventId;
        return Promise.resolve(processed.has(pkey(consumer, eventId)) ? { consumer, eventId } : null);
      },
    },
    bundle: {
      findFirst: (args: any) => {
        const b = bundles.find((x) => bundleMatches(x, args.where));
        return Promise.resolve(b ? { ...b } : null);
      },
      updateMany: (args: any) => {
        const hit = bundles.filter((b) => bundleMatches(b, args.where));
        hit.forEach((b) => Object.assign(b, args.data));
        return Promise.resolve({ count: hit.length });
      },
    },
    outboxEvent: {
      create: (args: any) => {
        outbox.push(args.data);
        return Promise.resolve({ id: `evt-${outbox.length}` });
      },
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => {
      const snapProcessed = new Set(processed);
      const snapOutboxLen = outbox.length;
      const snapBundles = bundles.map((b) => ({ ...b }));
      try {
        return await fn(txOps());
      } catch (err) {
        processed.clear();
        for (const m of snapProcessed) processed.add(m);
        outbox.length = snapOutboxLen;
        bundles.splice(0, bundles.length, ...snapBundles);
        throw err;
      }
    },
  } as unknown as PrismaClient;

  return { db, bundles, processed, outbox };
}

function makeStorage(opts: { uploadThrows?: boolean; downloadThrows?: boolean } = {}) {
  const uploads: Array<{ bucket: string; key: string; size: number }> = [];
  const storage: BundleStorage = {
    downloadFromS3: (_bucket, key) =>
      opts.downloadThrows
        ? Promise.reject(new Error("download failed"))
        : Promise.resolve(Buffer.from(`PDFDATA:${key}`)),
    uploadToS3: (bucket, key, body) => {
      if (opts.uploadThrows) return Promise.reject(new Error("s3 down"));
      uploads.push({ bucket, key, size: body.length });
      return Promise.resolve();
    },
  };
  return { storage, uploads };
}

const pdf: BundlePdfBuilder = {
  build: (docs) => Promise.resolve({ pdf: Buffer.from("MERGED"), totalPages: docs.length * 2 }),
};

const payload = { eventId: "evt-req-1", firmId: "firm-a", aggregateId: "b1" };

// -------------------------------------------------------------------------

describe("parseBundleJobPayload", () => {
  it("accepts a valid payload and rejects malformed ones", () => {
    expect(parseBundleJobPayload(payload)).toEqual(payload);
    expect(parseBundleJobPayload(null)).toBeNull();
    expect(parseBundleJobPayload({ eventId: "x" })).toBeNull();
    expect(parseBundleJobPayload({ eventId: "", firmId: "f", aggregateId: "b" })).toBeNull();
  });
});

describe("requestBundleGeneration", () => {
  it("transactionally sets GENERATING and records the requested event", async () => {
    const { db, bundles, outbox } = makeDb({ bundleStatus: "DRAFT" });
    const res = await requestBundleGeneration(db, ctxA, { matterId: "m1", bundleId: "b1" });
    expect(res).toMatchObject({ bundleId: "b1", status: "GENERATING" });
    expect(bundles[0].status).toBe("GENERATING");
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({
      eventType: "bundle.generation.requested",
      firmId: "firm-a",
      aggregateId: "b1",
    });
  });

  it("returns null for a cross-firm bundle and writes no event", async () => {
    const { db, outbox } = makeDb({ bundleFirmId: "firm-b", bundleStatus: "DRAFT" });
    const res = await requestBundleGeneration(db, ctxA, { matterId: "m1", bundleId: "b1" });
    expect(res).toBeNull();
    expect(outbox).toHaveLength(0);
  });

  it("leaves no orphaned outbox event if the transaction fails", async () => {
    const { db, bundles, outbox } = makeDb({ bundleStatus: "DRAFT", txOutboxThrows: true });
    await expect(
      requestBundleGeneration(db, ctxA, { matterId: "m1", bundleId: "b1" }),
    ).rejects.toThrow();
    // Rolled back: status unchanged and no event persisted.
    expect(bundles[0].status).toBe("DRAFT");
    expect(outbox).toHaveLength(0);
  });
});

describe("processBundleGeneration", () => {
  it("generates the artefact once and marks the bundle READY", async () => {
    const { db, bundles, outbox } = makeDb();
    const { storage, uploads } = makeStorage();
    const res = await processBundleGeneration({ db, storage, pdf }, payload);
    expect(res.status).toBe("generated");
    expect(bundles[0].status).toBe("READY");
    expect(bundles[0].storageKey).toBe("firm-a/m1/bundles/b1.pdf");
    expect(uploads).toHaveLength(1);
    expect(outbox.some((e) => e.eventType === "bundle.generated")).toBe(true);
  });

  it("does not regenerate on a duplicate event", async () => {
    const { db, processed } = makeDb();
    processed.add(`bundle-generation::${payload.eventId}`);
    const { storage, uploads } = makeStorage();
    const res = await processBundleGeneration({ db, storage, pdf }, payload);
    expect(res).toEqual({ status: "skipped", reason: "already-processed" });
    expect(uploads).toHaveLength(0);
  });

  it("cannot access another firm's bundle via a mismatched payload firmId", async () => {
    const { db } = makeDb({ bundleFirmId: "firm-a" });
    const { storage, uploads } = makeStorage();
    const res = await processBundleGeneration(
      { db, storage, pdf },
      { ...payload, firmId: "firm-b" },
    );
    expect(res).toEqual({ status: "skipped", reason: "bundle-not-found" });
    expect(uploads).toHaveLength(0);
  });

  it("handles a missing bundle safely", async () => {
    const { db } = makeDb();
    const { storage } = makeStorage();
    const res = await processBundleGeneration(
      { db, storage, pdf },
      { ...payload, aggregateId: "does-not-exist" },
    );
    expect(res).toEqual({ status: "skipped", reason: "bundle-not-found" });
  });

  it("records a safe FAILED state on storage failure and rethrows for retry", async () => {
    const { db, bundles } = makeDb();
    const { storage } = makeStorage({ uploadThrows: true });
    await expect(processBundleGeneration({ db, storage, pdf }, payload)).rejects.toThrow();
    expect(bundles[0].status).toBe("FAILED");
    expect(bundles[0].errorMessage).toBeTruthy();
    // Non-sensitive category only — never a stack trace or document content.
    expect(bundles[0].errorMessage).not.toContain("\n");
    expect(String(bundles[0].errorMessage).length).toBeLessThan(60);
  });

  it("marks FAILED when the bundle has no documents", async () => {
    const { db, bundles } = makeDb({ documents: [] });
    const { storage } = makeStorage();
    const res = await processBundleGeneration({ db, storage, pdf }, payload);
    expect(res).toEqual({ status: "failed", reason: "no-documents" });
    expect(bundles[0].status).toBe("FAILED");
  });

  it("never logs confidential document content", async () => {
    const logs: unknown[] = [];
    const { db } = makeDb({ documents: [{ fileName: "TOP-SECRET.pdf" }] });
    const { storage } = makeStorage();
    await processBundleGeneration(
      { db, storage, pdf, logger: (e) => logs.push(e) },
      payload,
    );
    const serialised = JSON.stringify(logs);
    expect(serialised).not.toContain("TOP-SECRET");
    expect(serialised).not.toContain("PDFDATA");
  });
});

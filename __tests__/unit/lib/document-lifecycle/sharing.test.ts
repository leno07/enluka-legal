import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import {
  createShare,
  revokeShare,
  revokeAllSharesForDocument,
  resolvePublicShare,
} from "@/lib/document-lifecycle/sharing";
import { hashShareToken } from "@/lib/document-lifecycle/keys";

/* eslint-disable @typescript-eslint/no-explicit-any */

const ctx = (firmId = "firm-a"): TenantContext => ({ firmId, userId: "u-a", role: "SOLICITOR" });

describe("createShare", () => {
  it("stores ONLY the token hash and returns the raw token once", async () => {
    let stored: any = null;
    const db: any = {
      document: { findFirst: (a: any) => Promise.resolve(a.where.matter.firmId === "firm-a" ? { id: "d1", fileName: "f.pdf" } : null) },
      documentShare: { create: (args: any) => { stored = args.data; return Promise.resolve({ id: "s1", expiresAt: args.data.expiresAt }); } },
    };
    const created = await createShare({ db: db as PrismaClient, ctx: ctx(), now: () => new Date("2026-07-01") }, "d1", { expiresInDays: 7 });
    expect(created!.token).toBeTruthy();
    // The stored record holds the HASH, never the raw token.
    expect(stored.tokenHash).toBe(hashShareToken(created!.token));
    expect(JSON.stringify(stored)).not.toContain(created!.token);
    // Conservative expiry applied.
    expect(created!.expiresAt.getTime()).toBe(new Date("2026-07-08").getTime());
  });

  it("clamps the expiry to the configured maximum", async () => {
    let stored: any = null;
    const db: any = {
      document: { findFirst: () => Promise.resolve({ id: "d1", fileName: "f.pdf" }) },
      documentShare: { create: (args: any) => { stored = args.data; return Promise.resolve({ id: "s1", expiresAt: args.data.expiresAt }); } },
    };
    const now = new Date("2026-07-01");
    await createShare({ db: db as PrismaClient, ctx: ctx(), now: () => now }, "d1", { expiresInDays: 9999 });
    const days = Math.round((stored.expiresAt.getTime() - now.getTime()) / 86_400_000);
    expect(days).toBeLessThanOrEqual(30);
  });

  it("returns null for a cross-firm document (rejected)", async () => {
    const db: any = { document: { findFirst: () => Promise.resolve(null) } };
    expect(await createShare({ db: db as PrismaClient, ctx: ctx("firm-b") }, "d1", { expiresInDays: 7 })).toBeNull();
  });
});

describe("revokeShare", () => {
  it("revokes immediately and is firm-scoped", async () => {
    let where: any = null;
    const db: any = { documentShare: { updateMany: (a: any) => { where = a.where; return Promise.resolve({ count: 1 }); } } };
    const ok = await revokeShare({ db: db as PrismaClient, ctx: ctx() }, "d1", "s1");
    expect(ok).toBe(true);
    expect(where.firmId).toBe("firm-a");
    expect(where.status).toBe("ACTIVE");
  });

  it("revokeAllSharesForDocument revokes every active share (used on deletion)", async () => {
    const db: any = { documentShare: { updateMany: () => Promise.resolve({ count: 3 }) } };
    expect(await revokeAllSharesForDocument({ db: db as PrismaClient, ctx: ctx() }, "d1")).toBe(3);
  });
});

// ---- Public resolution -----------------------------------------------------

function activeShareDb(over: any = {}) {
  const share = {
    id: "s1",
    firmId: "firm-a",
    status: "ACTIVE",
    expiresAt: new Date("2026-08-01"),
    maximumDownloads: null,
    downloadCount: 0,
    document: {
      fileName: "brief.pdf",
      storageKey: "firm-a/m1/d1/v1.pdf",
      bucket: "documents",
      mimeType: "application/pdf",
      fileSize: 100,
      retention: null,
    },
    ...over,
  };
  const calls: any = { updateMany: [] };
  const db: any = {
    documentShare: {
      findUnique: () => Promise.resolve(share),
      updateMany: (a: any) => { calls.updateMany.push(a); return Promise.resolve({ count: 1 }); },
    },
  };
  return { db: db as PrismaClient, calls, share };
}

describe("resolvePublicShare", () => {
  const now = new Date("2026-07-15");

  it("resolves an active share and increments the download count transactionally", async () => {
    const { db, calls } = activeShareDb();
    const res = await resolvePublicShare(db, "a-valid-looking-token-value", now);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.storageKey).toBe("firm-a/m1/d1/v1.pdf");
      expect(res.public.fileName).toBe("brief.pdf");
    }
    // The increment happened.
    expect(calls.updateMany.some((c: any) => c.data?.downloadCount?.increment === 1)).toBe(true);
  });

  it("rejects an unknown token generically (no existence disclosure)", async () => {
    const db: any = { documentShare: { findUnique: () => Promise.resolve(null) } };
    expect(await resolvePublicShare(db as PrismaClient, "totally-unknown-token", now)).toEqual({ ok: false });
  });

  it("rejects an expired link", async () => {
    const { db } = activeShareDb({ expiresAt: new Date("2026-07-01") });
    expect(await resolvePublicShare(db, "a-valid-looking-token-value", now)).toEqual({ ok: false });
  });

  it("rejects a revoked link", async () => {
    const { db } = activeShareDb({ status: "REVOKED" });
    expect(await resolvePublicShare(db, "a-valid-looking-token-value", now)).toEqual({ ok: false });
  });

  it("enforces the download limit", async () => {
    const { db } = activeShareDb({ maximumDownloads: 2, downloadCount: 2 });
    expect(await resolvePublicShare(db, "a-valid-looking-token-value", now)).toEqual({ ok: false });
  });

  it("blocks a document under legal hold from public download", async () => {
    const { db } = activeShareDb({ document: { fileName: "x.pdf", storageKey: "k", bucket: "documents", mimeType: "application/pdf", fileSize: 1, retention: { legalHold: true } } });
    expect(await resolvePublicShare(db, "a-valid-looking-token-value", now)).toEqual({ ok: false });
  });

  it("rejects a suspiciously short token before any lookup", async () => {
    const db: any = { documentShare: { findUnique: () => { throw new Error("should not be called"); } } };
    expect(await resolvePublicShare(db as PrismaClient, "short", now)).toEqual({ ok: false });
  });
});

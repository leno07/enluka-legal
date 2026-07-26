import { describe, it, expect } from "vitest";
import {
  versionUploadIntentSchema,
  restoreVersionSchema,
  retentionSchema,
  legalHoldApplySchema,
  legalHoldReleaseSchema,
  createShareSchema,
} from "@/lib/validators/document-lifecycle";

describe("versionUploadIntentSchema", () => {
  it("accepts a valid intent", () => {
    expect(versionUploadIntentSchema.safeParse({ fileName: "a.pdf", mimeType: "application/pdf", fileSize: 10 }).success).toBe(true);
  });

  it("rejects a client-submitted version number and any unknown field (mass assignment)", () => {
    const r = versionUploadIntentSchema.safeParse({ fileName: "a.pdf", mimeType: "application/pdf", fileSize: 10, versionNumber: 99 });
    expect(r.success).toBe(false);
    const r2 = versionUploadIntentSchema.safeParse({ fileName: "a.pdf", mimeType: "application/pdf", fileSize: 10, firmId: "x", storageKey: "y" });
    expect(r2.success).toBe(false);
  });
});

describe("restoreVersionSchema", () => {
  it("requires a positive integer version number", () => {
    expect(restoreVersionSchema.safeParse({ versionNumber: 2 }).success).toBe(true);
    expect(restoreVersionSchema.safeParse({ versionNumber: 0 }).success).toBe(false);
    expect(restoreVersionSchema.safeParse({ versionNumber: -1 }).success).toBe(false);
  });
});

describe("retentionSchema", () => {
  it("accepts a classification + disposition and rejects legalHold injection", () => {
    expect(retentionSchema.safeParse({ classification: "Client file", disposition: "RETAIN" }).success).toBe(true);
    // legalHold is NOT settable via retention.
    expect(retentionSchema.safeParse({ classification: "X", disposition: "RETAIN", legalHold: true }).success).toBe(false);
  });

  it("rejects an unknown disposition", () => {
    expect(retentionSchema.safeParse({ classification: "X", disposition: "PURGE" }).success).toBe(false);
  });
});

describe("legal hold schemas", () => {
  it("apply requires a reason", () => {
    expect(legalHoldApplySchema.safeParse({ reason: "Litigation anticipated" }).success).toBe(true);
    expect(legalHoldApplySchema.safeParse({ reason: "x" }).success).toBe(false);
    expect(legalHoldApplySchema.safeParse({}).success).toBe(false);
  });

  it("release requires a reason AND explicit confirmation", () => {
    expect(legalHoldReleaseSchema.safeParse({ reason: "Matter closed", confirm: true }).success).toBe(true);
    expect(legalHoldReleaseSchema.safeParse({ reason: "Matter closed" }).success).toBe(false);
    expect(legalHoldReleaseSchema.safeParse({ reason: "Matter closed", confirm: false }).success).toBe(false);
  });
});

describe("createShareSchema", () => {
  it("accepts expiry with optional limit and recipient email", () => {
    expect(createShareSchema.safeParse({ expiresInDays: 7 }).success).toBe(true);
    expect(createShareSchema.safeParse({ expiresInDays: 7, maximumDownloads: 3, recipientEmail: "a@b.com" }).success).toBe(true);
  });

  it("rejects a non-positive expiry, an over-long expiry and unknown fields", () => {
    expect(createShareSchema.safeParse({ expiresInDays: 0 }).success).toBe(false);
    expect(createShareSchema.safeParse({ expiresInDays: 1000 }).success).toBe(false);
    expect(createShareSchema.safeParse({ expiresInDays: 7, token: "x" }).success).toBe(false);
  });
});

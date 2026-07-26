import { z } from "zod";

/**
 * Document lifecycle validators (Milestone 2C2B). `.strict()` rejects unknown
 * fields (prevents mass assignment — e.g. an injected firmId, versionNumber,
 * storageKey, tokenHash or status). A client can NEVER submit a version number.
 */

export const versionUploadIntentSchema = z
  .object({
    fileName: z.string().min(1).max(500),
    mimeType: z.string().min(1).max(200),
    fileSize: z.number().int().positive().max(100 * 1024 * 1024),
    note: z.string().max(500).optional(),
  })
  .strict();

export const versionCompleteSchema = z
  .object({ versionId: z.string().min(1) })
  .strict();

export const restoreVersionSchema = z
  .object({ versionNumber: z.number().int().positive() })
  .strict();

export const retentionSchema = z
  .object({
    classification: z.string().min(1).max(120),
    reviewAt: z.string().datetime().nullable().optional(),
    disposition: z.enum(["REVIEW", "RETAIN", "DESTROY", "TRANSFER"]),
    reviewNote: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const legalHoldApplySchema = z
  .object({ reason: z.string().min(3).max(1000) })
  .strict();

export const legalHoldReleaseSchema = z
  .object({
    reason: z.string().min(3).max(1000),
    confirm: z.literal(true),
  })
  .strict();

export const createShareSchema = z
  .object({
    expiresInDays: z.number().int().positive().max(90),
    maximumDownloads: z.number().int().positive().max(10000).optional(),
    recipientEmail: z.string().email().max(320).optional(),
    note: z.string().max(500).optional(),
  })
  .strict();

export type VersionUploadIntentInput = z.infer<typeof versionUploadIntentSchema>;
export type RetentionFormInput = z.infer<typeof retentionSchema>;
export type CreateShareFormInput = z.infer<typeof createShareSchema>;

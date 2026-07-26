import { z } from "zod";

/**
 * Workspace document validators (Milestone 2C2A). `.strict()` rejects unknown
 * fields (prevents mass assignment — e.g. an injected firmId, storageKey, hash,
 * uploader or status). Editable metadata is limited to category + description.
 */
const CATEGORY = z.enum([
  "COURT_ORDER", "WITNESS_STATEMENT", "EXPERT_REPORT", "SKELETON_ARGUMENT",
  "CORRESPONDENCE", "EVIDENCE", "PLEADING", "APPLICATION", "OTHER",
]);

/** Central, stricter upload-intent (allow-list enforced separately server-side). */
export const uploadIntentSchema = z
  .object({
    matterId: z.string().min(1, "A matter is required"),
    fileName: z.string().min(1).max(500),
    mimeType: z.string().min(1).max(200),
    fileSize: z.number().int().positive().max(100 * 1024 * 1024),
    category: CATEGORY.optional(),
    description: z.string().max(1000).optional(),
  })
  .strict();

export const updateDocumentMetadataSchema = z
  .object({
    category: CATEGORY.optional(),
    description: z.string().max(1000).nullable().optional(),
  })
  .strict();

export type UploadIntentInput = z.infer<typeof uploadIntentSchema>;
export type UpdateDocumentMetadataInput = z.infer<typeof updateDocumentMetadataSchema>;

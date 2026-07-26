import { z } from "zod";

/**
 * Contact validation (Milestone 2C1). `.strict()` rejects unknown fields to
 * prevent mass assignment (e.g. an injected `firmId` or `archivedAt`). Tenant
 * identity is never accepted from the payload — it comes from the server context.
 */
const addressSchema = z.record(z.string().max(40), z.string().max(200));

export const createContactSchema = z
  .object({
    type: z.enum(["PERSON", "ORGANISATION"]),
    displayName: z.string().min(1, "Display name is required").max(200),
    firstName: z.string().max(100).optional(),
    lastName: z.string().max(100).optional(),
    organisationName: z.string().max(200).optional(),
    email: z.string().email("Enter a valid email").max(200).optional(),
    phone: z.string().max(50).optional(),
    address: addressSchema.optional(),
  })
  .strict();

export const updateContactSchema = z
  .object({
    type: z.enum(["PERSON", "ORGANISATION"]).optional(),
    displayName: z.string().min(1).max(200).optional(),
    firstName: z.string().max(100).nullable().optional(),
    lastName: z.string().max(100).nullable().optional(),
    organisationName: z.string().max(200).nullable().optional(),
    email: z.string().email().max(200).nullable().optional(),
    phone: z.string().max(50).nullable().optional(),
    address: addressSchema.nullable().optional(),
  })
  .strict();

export const linkContactSchema = z
  .object({
    contactId: z.string().min(1, "A contact is required"),
  })
  .strict();

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;

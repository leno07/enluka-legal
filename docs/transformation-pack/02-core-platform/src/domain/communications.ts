import { z } from "zod";
import { parsePhoneNumberFromString } from "libphonenumber-js";

export const BirthdayCandidateSchema = z.object({
  firmId: z.string(),
  contactId: z.string(),
  preferredName: z.string().min(1).max(80),
  mobile: z.string(),
  localDate: z.string().date(),
  timeZone: z.string().default("Europe/London"),
  consentGranted: z.boolean(),
  loyaltySuppressed: z.boolean(),
  deceased: z.boolean(),
  restrictedMatter: z.boolean(),
});

export type BirthdayCandidate = z.infer<typeof BirthdayCandidateSchema>;

export function evaluateBirthdaySms(candidate: BirthdayCandidate):
  | { allowed: true; e164: string }
  | { allowed: false; reason: string } {
  if (!candidate.consentGranted) return { allowed: false, reason: "SMS loyalty consent not granted" };
  if (candidate.loyaltySuppressed) return { allowed: false, reason: "Loyalty communication suppressed" };
  if (candidate.deceased) return { allowed: false, reason: "Client marked deceased" };
  if (candidate.restrictedMatter) return { allowed: false, reason: "Restricted or sensitive matter" };

  const phone = parsePhoneNumberFromString(candidate.mobile, "GB");
  if (!phone?.isValid()) return { allowed: false, reason: "Invalid mobile number" };
  return { allowed: true, e164: phone.number };
}

export function renderBirthdayMessage(template: string, preferredName: string, firmName: string): string {
  return template
    .replaceAll("{{preferredName}}", preferredName)
    .replaceAll("{{firmName}}", firmName)
    .trim();
}

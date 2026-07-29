import type { CitationTreatmentState, ResearchJurisdiction } from "../contracts";

/**
 * Citation validation (Milestone 3P, s.15).
 *
 * Distinguishes citation FORMAT validity from legal-TREATMENT validity, and never
 * claims an authority is "good law" without authorised citator evidence or
 * qualified human review. Invented or unresolved citations are rejected; sources
 * the user cannot access are refused; jurisdiction mismatches and conflicting
 * duplicates are flagged. Pure and testable.
 */

/**
 * UK neutral-citation format check (e.g. "[2020] UKSC 1", "[2019] EWCA Civ 123",
 * "[2018] EWHC 456 (Ch)", "[2021] UKUT 100 (TCC)"). This validates FORMAT only —
 * never legal treatment.
 */
const NEUTRAL_CITATION = /^\[(\d{4})\]\s+(UKSC|UKPC|UKHL|EWCA|EWHC|UKUT|UKFTT|EWCOP|EWFC)\b.*\d+.*$/;

export function isValidNeutralCitationFormat(citation: string): boolean {
  return NEUTRAL_CITATION.test(citation.trim());
}

export interface CitationAssessmentInput {
  citation: string;
  /** Did an authorised provider locate a matching authority? */
  authorityLocated: boolean;
  /** Provider-returned treatment provenance (citator), if any. */
  providerTreatment: CitationTreatmentState | null;
  /** Is the current user entitled to access the located source? */
  userEntitledToSource: boolean;
  /** The subject jurisdiction the research targets, and the authority's jurisdiction. */
  targetJurisdiction: ResearchJurisdiction | null;
  authorityJurisdiction: ResearchJurisdiction | null;
  /** A qualified human reviewer has recorded a treatment (overrides "unavailable"). */
  qualifiedHumanReview?: CitationTreatmentState | null;
}

export interface CitationAssessment {
  state: CitationTreatmentState;
  formatValid: boolean;
  jurisdictionMismatch: boolean;
  reasons: string[];
}

/**
 * Assess a citation into a treatment state. Fails closed: an unlocated or
 * inaccessible citation never reaches a positive state.
 */
export function assessCitation(input: CitationAssessmentInput): CitationAssessment {
  const reasons: string[] = [];
  const formatValid = isValidNeutralCitationFormat(input.citation);
  const jurisdictionMismatch =
    input.targetJurisdiction !== null &&
    input.authorityJurisdiction !== null &&
    input.targetJurisdiction !== input.authorityJurisdiction;
  if (jurisdictionMismatch) reasons.push("The authority is from a different jurisdiction than the research target.");

  // Reject an unlocated / invented citation.
  if (!input.authorityLocated) {
    if (!formatValid) reasons.push("Citation format is not a recognised neutral citation and no authority was located.");
    else reasons.push("No authority was located for this citation.");
    return { state: "INVALID_OR_UNRESOLVED", formatValid, jurisdictionMismatch, reasons };
  }

  // Refuse a source the user cannot access.
  if (!input.userEntitledToSource) {
    reasons.push("You are not entitled to access this source.");
    return { state: "REQUIRES_MANUAL_CHECK", formatValid, jurisdictionMismatch, reasons };
  }

  // A qualified human review is authoritative for treatment.
  if (input.qualifiedHumanReview) {
    return { state: input.qualifiedHumanReview, formatValid, jurisdictionMismatch, reasons };
  }

  // Provider citator evidence.
  if (input.providerTreatment) {
    return { state: input.providerTreatment, formatValid, jurisdictionMismatch, reasons };
  }

  // Located and accessible, but no treatment evidence => manual check / unavailable.
  reasons.push("Treatment information is not available; a manual check is required.");
  return { state: "TREATMENT_UNAVAILABLE", formatValid, jurisdictionMismatch, reasons };
}

/**
 * Whether a "good law" claim may be shown. ONLY when a licensed provider verified
 * it, or a qualified human review recorded a positive treatment. Never otherwise
 * — no "good law" badge is shown for any other state.
 */
export function mayClaimGoodLaw(state: CitationTreatmentState): boolean {
  return state === "VERIFIED_BY_LICENSED_PROVIDER";
}

/**
 * Flag duplicate citations that carry CONFLICTING metadata (e.g. same citation,
 * different court or date). Duplicates are surfaced, never silently merged.
 */
export function findConflictingDuplicates(
  authorities: readonly { citation: string; court: string | null; decisionDate: string | null; providerKey: string }[],
): { citation: string; providers: string[] }[] {
  const byCitation = new Map<string, { court: string | null; date: string | null; providers: Set<string> }>();
  const conflicts: { citation: string; providers: string[] }[] = [];
  for (const a of authorities) {
    const key = a.citation.trim().toLowerCase();
    if (!key) continue;
    const existing = byCitation.get(key);
    if (!existing) {
      byCitation.set(key, { court: a.court, date: a.decisionDate, providers: new Set([a.providerKey]) });
    } else {
      existing.providers.add(a.providerKey);
      if ((a.court ?? "") !== (existing.court ?? "") || (a.decisionDate ?? "") !== (existing.date ?? "")) {
        conflicts.push({ citation: a.citation, providers: [...existing.providers] });
      }
    }
  }
  return conflicts;
}

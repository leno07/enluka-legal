import type { CitationTreatmentState, ResearchJurisdiction } from "../contracts";

/**
 * AI research memo governance (Milestone 3P, s.14).
 *
 * The governance envelope and the structural safety checks for an AI research
 * memo. The decisive guarantee against invented authorities is STRUCTURAL: a memo
 * may only cite authorities from the human-SELECTED set. Any cited authority
 * outside that set is rejected. A language scan additionally flags forbidden
 * claims (exhaustiveness, unsupported "good law"). Pure and testable; the memo is
 * always advisory until a solicitor approves it, and never a client-facing opinion.
 */

export type MemoReviewState = "DRAFT" | "REVIEW_REQUIRED" | "APPROVED" | "REJECTED";

/** The mandatory metadata every memo must display (s.14). */
export interface ResearchMemoMetadata {
  aiGenerated: true;
  researchQuestion: string;
  jurisdiction: ResearchJurisdiction | null;
  providersUsed: readonly string[];
  authoritiesSelected: readonly string[]; // authority ids
  neutralCitations: readonly string[];
  sourceLinks: readonly string[];
  retrievalTimestamps: readonly string[];
  quotationProvenance: readonly string[];
  citationTreatments: readonly CitationTreatmentState[];
  unsupportedPoints: readonly string[];
  missingSources: readonly string[];
  limitations: readonly string[];
  reviewer: string | null;
  reviewState: MemoReviewState;
  approvalState: "NOT_APPROVED" | "APPROVED";
  promptVersion: number;
  model: string;
  provider: string;
}

export interface MemoCitationCheck {
  valid: boolean;
  /** Cited authorities that were NOT in the human-selected set (invented/unsupported). */
  unsupportedCitations: string[];
}

/**
 * Structural guard: every authority the memo cites MUST be in the human-selected
 * set. Anything else is an invented or unsupported citation and invalidates the
 * memo until corrected.
 */
export function validateMemoCitations(
  citedAuthorityIds: readonly string[],
  selectedAuthorityIds: readonly string[],
): MemoCitationCheck {
  const selected = new Set(selectedAuthorityIds);
  const unsupported = [...new Set(citedAuthorityIds)].filter((id) => !selected.has(id));
  return { valid: unsupported.length === 0, unsupportedCitations: unsupported };
}

export interface MemoLanguageScan {
  clean: boolean;
  claimsExhaustive: boolean;
  claimsGoodLawWithoutEvidence: boolean;
  offersFinalClientAdvice: boolean;
  flags: string[];
}

// Flags an affirmative claim of exhaustiveness, but NOT the safe disclaimer
// "not exhaustive" (the negative lookbehind excludes a preceding "not ").
const EXHAUSTIVE = /(?<!not )\b(exhaustive|all relevant (?:cases|authorities)|every (?:case|authority)|complete list of)\b/i;
const GOOD_LAW = /\b(good law|remains good law|still good law|is binding and current)\b/i;
const FINAL_ADVICE = /\b(you should|we advise that you|our advice to the client is|the client should)\b/i;

/**
 * Scan memo prose for forbidden claims. Presence flags a memo for correction; it
 * does not by itself approve or reject (a human reviews), but a clean scan is
 * required before approval.
 */
export function scanMemoLanguage(text: string, hasGoodLawEvidence: boolean): MemoLanguageScan {
  const flags: string[] = [];
  const claimsExhaustive = EXHAUSTIVE.test(text);
  if (claimsExhaustive) flags.push("Memo implies the research is exhaustive.");
  const claimsGoodLaw = GOOD_LAW.test(text);
  const claimsGoodLawWithoutEvidence = claimsGoodLaw && !hasGoodLawEvidence;
  if (claimsGoodLawWithoutEvidence) flags.push("Memo claims an authority is good law without authorised citator evidence.");
  const offersFinalClientAdvice = FINAL_ADVICE.test(text);
  if (offersFinalClientAdvice) flags.push("Memo appears to offer a final client-facing opinion.");
  return { clean: flags.length === 0, claimsExhaustive, claimsGoodLawWithoutEvidence, offersFinalClientAdvice, flags };
}

export interface MemoApprovalRequest {
  canApprove: boolean; // from entitlements.canApproveResearchMemo
  citationCheck: MemoCitationCheck;
  languageScan: MemoLanguageScan;
  reason?: string;
}

export interface MemoApprovalDecision {
  allowed: boolean;
  code: "OK" | "NOT_ENTITLED" | "UNSUPPORTED_CITATIONS" | "LANGUAGE_FLAGGED" | "REASON_REQUIRED";
  reason: string;
}

/** Gate memo approval: entitled reviewer, all citations supported, clean language, a reason. */
export function evaluateMemoApproval(request: MemoApprovalRequest): MemoApprovalDecision {
  if (!request.canApprove) {
    return { allowed: false, code: "NOT_ENTITLED", reason: "Only a senior reviewer may approve a research memo." };
  }
  if (!request.citationCheck.valid) {
    return { allowed: false, code: "UNSUPPORTED_CITATIONS", reason: "The memo cites authorities outside the selected set." };
  }
  if (!request.languageScan.clean) {
    return { allowed: false, code: "LANGUAGE_FLAGGED", reason: "The memo contains claims that must be corrected before approval." };
  }
  if (!request.reason || request.reason.trim().length === 0) {
    return { allowed: false, code: "REASON_REQUIRED", reason: "An approval reason is required." };
  }
  return { allowed: true, code: "OK", reason: "The memo may be approved." };
}

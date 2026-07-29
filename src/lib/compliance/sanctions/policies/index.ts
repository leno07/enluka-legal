import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import type { SanctionsSnapshotValidation } from "../contracts";
import type { SanctionsMatchAssessment } from "../matching";

/**
 * Sanctions screening policy (Milestone 3N, s.6, s.8).
 *
 * Encodes the statuses and the decision rules, keeping the central invariant
 * explicit: the SYSTEM and the AI never clear or confirm a sanctions match. A
 * screening can only reach a cleared/confirmed state through a decision recorded
 * by an authorised human reviewer, with a reason. AI may EXPLAIN candidate reasons
 * (elsewhere), never decide.
 */

export type SanctionsScreeningStatus =
  | "NOT_SCREENED"
  | "SCREENING_PENDING"
  | "NO_POTENTIAL_MATCH"
  | "POTENTIAL_MATCH"
  | "FURTHER_INFORMATION_REQUIRED"
  | "ESCALATED"
  | "CLEARED_BY_AUTHORISED_REVIEWER"
  | "CONFIRMED_MATCH"
  | "SCREENING_ERROR"
  | "SCREENING_STALE";

/** Human decision outcomes a reviewer may record. */
export type SanctionsDecisionOutcome =
  | "FALSE_POSITIVE"
  | "POTENTIAL_MATCH"
  | "CONFIRMED_MATCH"
  | "FURTHER_INFORMATION_REQUIRED"
  | "ESCALATED_TO_MLRO"
  | "CLEARED_NO_MATCH";

/**
 * The statuses that only a HUMAN decision may set. The system never transitions a
 * screening into any of these; a machine result stops at POTENTIAL_MATCH / etc.
 */
export const HUMAN_ONLY_STATUSES: readonly SanctionsScreeningStatus[] = [
  "CLEARED_BY_AUTHORISED_REVIEWER",
  "CONFIRMED_MATCH",
];

/**
 * Derive the screening status a SYSTEM run may set from the validation outcome and
 * the machine assessments. It never returns a human-only status: at most it flags
 * POTENTIAL_MATCH for a human to review.
 */
export function deriveSystemScreeningStatus(
  validation: SanctionsSnapshotValidation,
  assessments: readonly SanctionsMatchAssessment[],
  options: { stale?: boolean } = {},
): SanctionsScreeningStatus {
  if (!validation.valid) return "SCREENING_ERROR";
  if (options.stale) return "SCREENING_STALE";
  return assessments.length > 0 ? "POTENTIAL_MATCH" : "NO_POTENTIAL_MATCH";
}

/**
 * The system/AI can NEVER clear or confirm a match. This function exists so the
 * invariant is testable and cannot be quietly changed: it always returns false.
 */
export function canSystemClearOrConfirm(): false {
  return false;
}

export type SanctionsDecisionRequest = Readonly<{
  context: WorkspaceContext;
  outcome: SanctionsDecisionOutcome;
  reason?: string;
  /** True only for a human-initiated action. AI-initiated decisions are refused. */
  humanInitiated: boolean;
}>;

export type SanctionsDecisionCheck = Readonly<{
  allowed: boolean;
  code: "OK" | "NOT_ENTITLED" | "REASON_REQUIRED" | "NOT_HUMAN" | "NOT_A_DECISION";
  reason: string;
}>;

const VALID_OUTCOMES = new Set<SanctionsDecisionOutcome>([
  "FALSE_POSITIVE",
  "POTENTIAL_MATCH",
  "CONFIRMED_MATCH",
  "FURTHER_INFORMATION_REQUIRED",
  "ESCALATED_TO_MLRO",
  "CLEARED_NO_MATCH",
]);

/**
 * Gate a sanctions decision. Fails closed unless: the actor is human, holds the
 * record-decisions capability, supplies a reason, and the outcome is a recognised
 * decision. Escalation to the MLRO requires the escalate capability.
 */
export function evaluateSanctionsDecision(request: SanctionsDecisionRequest): SanctionsDecisionCheck {
  if (!request.humanInitiated) {
    return { allowed: false, code: "NOT_HUMAN", reason: "Only an authorised human reviewer may decide a sanctions match." };
  }
  if (!VALID_OUTCOMES.has(request.outcome)) {
    return { allowed: false, code: "NOT_A_DECISION", reason: "Unrecognised decision outcome." };
  }
  const needsEscalation = request.outcome === "ESCALATED_TO_MLRO";
  const entitled = request.context.has("compliance.recordDecisions") && (!needsEscalation || request.context.has("compliance.escalateMlro"));
  if (!entitled) {
    return { allowed: false, code: "NOT_ENTITLED", reason: "You are not authorised to record this sanctions decision." };
  }
  if (!request.reason || request.reason.trim().length === 0) {
    return { allowed: false, code: "REASON_REQUIRED", reason: "A decision reason is required." };
  }
  return { allowed: true, code: "OK", reason: "Decision may be recorded." };
}

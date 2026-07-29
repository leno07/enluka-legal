import type { NormalisedSanctionsEntry, SanctionsScreeningInput } from "../contracts";
import { deriveSystemScreeningStatus, type SanctionsScreeningStatus } from "../policies";
import type { SanctionsSnapshotValidation } from "../contracts";
import { screen, type CandidateEvidence, type ScreeningConfig, DEFAULT_SCREENING_CONFIG } from "./engine";

/**
 * Screening workflow and trigger policy (Milestone 3O, s.5).
 *
 * Orchestrates: screening-input snapshot -> deterministic matching against the
 * active snapshot -> candidate creation -> a SYSTEM status that never exceeds
 * POTENTIAL_MATCH. Clearing, confirming and escalating remain human decisions
 * (see the 3N policy). Triggers are configurable and must be approved by the firm;
 * conflict checking remains a separate workflow.
 */

/** Every point at which a screening may be triggered (s.5). */
export const SCREENING_TRIGGERS = [
  "ENQUIRY_CREATED",
  "CONTACT_CREATED",
  "BENEFICIAL_OWNER_CREATED",
  "CLIENT_ONBOARDING",
  "MATTER_OPENING",
  "IDENTITY_DATA_CHANGED",
  "BEFORE_RECEIPT_OF_FUNDS",
  "BEFORE_RELEVANT_TRANSACTION",
  "OFFICIAL_LIST_UPDATE",
  "PERIODIC_MONITORING",
] as const;
export type ScreeningTrigger = (typeof SCREENING_TRIGGERS)[number];

/** A firm-configurable, approved trigger policy. Unknown triggers are off. */
export interface TriggerPolicy {
  enabledTriggers: readonly ScreeningTrigger[];
  policyVersion: string;
}

export function isTriggerEnabled(policy: TriggerPolicy, trigger: ScreeningTrigger): boolean {
  return policy.enabledTriggers.includes(trigger);
}

export interface ScreeningResult {
  status: SanctionsScreeningStatus;
  candidates: readonly CandidateEvidence[];
  /** The input snapshot actually used, for reproducibility and audit. */
  inputSnapshot: SanctionsScreeningInput;
  matchingConfigVersion: string;
}

/**
 * Run a screening against the active snapshot's entries. Produces candidates and a
 * SYSTEM status only (POTENTIAL_MATCH / NO_POTENTIAL_MATCH / ERROR / STALE). It
 * never clears or confirms — those are recorded by a human via the 3N decision
 * gate.
 */
export function runScreening(args: {
  input: SanctionsScreeningInput;
  entries: readonly NormalisedSanctionsEntry[];
  validation: SanctionsSnapshotValidation;
  stale?: boolean;
  config?: ScreeningConfig;
}): ScreeningResult {
  const config = args.config ?? DEFAULT_SCREENING_CONFIG;
  const candidates = screen(args.input, args.entries, config);
  // Map engine evidence to the count the 3N status derivation expects.
  const status = deriveSystemScreeningStatus(
    args.validation,
    candidates.map((c) => ({ sourceUniqueId: c.sourceUniqueId } as never)),
    { stale: args.stale },
  );
  return {
    status,
    candidates,
    inputSnapshot: args.input,
    matchingConfigVersion: candidates[0]?.matchingConfigVersion ?? "sanctions-screening-config-v1",
  };
}

/**
 * Client-onboarding workflow policy (Milestone 3N, s.9).
 *
 * Describes the ordered onboarding workflow and maps an internal case to a
 * CLIENT-FACING status. It hard-codes NO regulatory outcome: the stages are a
 * process, and each gate (conflict, sanctions, PEP, AML, source of funds) is
 * decided by an authorised human elsewhere. This module only decides what a client
 * is told about progress, in safe, non-confidential terms.
 */

/** The ordered onboarding workflow stages (internal). */
export const ONBOARDING_STAGES = [
  "ENQUIRY",
  "DUPLICATE_SEARCH",
  "CONFLICT_SEARCH",
  "IDENTITY_INFORMATION",
  "SANCTIONS_SCREENING",
  "PEP_CHECK",
  "AML_RISK_REVIEW",
  "BENEFICIAL_OWNERSHIP",
  "SOURCE_OF_FUNDS",
  "SOURCE_OF_WEALTH",
  "ENGAGEMENT_DOCUMENTATION",
  "APPROVAL",
  "MATTER_OPENING",
] as const;
export type OnboardingStage = (typeof ONBOARDING_STAGES)[number];

/** Client-facing statuses (s.9). Deliberately coarse and non-confidential. */
export type ClientOnboardingStatus =
  | "ACTION_REQUIRED"
  | "UNDER_REVIEW"
  | "MORE_INFORMATION_REQUIRED"
  | "COMPLETED"
  | "CONTACT_THE_FIRM";

/**
 * The internal signals that drive the client-facing status. These are booleans
 * ABOUT process state, never the confidential results themselves.
 */
export interface OnboardingProgressSignals {
  clientActionOutstanding: boolean;
  moreInformationRequested: boolean;
  /** Something needs the client to speak to the firm (e.g. an escalation), stated neutrally. */
  requiresFirmContact: boolean;
  completed: boolean;
}

/**
 * Map internal progress to a client-facing status. Order matters: a request for
 * the client to act comes first; a blocking situation is surfaced neutrally as
 * "contact the firm" without revealing why (no sanctions/PEP/conflict reason).
 */
export function clientFacingStatus(signals: OnboardingProgressSignals): ClientOnboardingStatus {
  if (signals.completed) return "COMPLETED";
  if (signals.requiresFirmContact) return "CONTACT_THE_FIRM";
  if (signals.moreInformationRequested) return "MORE_INFORMATION_REQUIRED";
  if (signals.clientActionOutstanding) return "ACTION_REQUIRED";
  return "UNDER_REVIEW";
}

/** A friendly, non-confidential explanation shown to the client for each status. */
export const CLIENT_STATUS_MESSAGE: Readonly<Record<ClientOnboardingStatus, string>> = {
  ACTION_REQUIRED: "There is something we need you to do to continue.",
  UNDER_REVIEW: "Thank you. We are reviewing your information.",
  MORE_INFORMATION_REQUIRED: "We need a little more information from you.",
  COMPLETED: "Your onboarding is complete.",
  CONTACT_THE_FIRM: "Please contact our team so we can help you continue.",
};

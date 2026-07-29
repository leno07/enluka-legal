/**
 * Client onboarding task catalogue (Milestone 3O, s.9).
 *
 * The client-facing tasks a firm may ask a client to complete during onboarding.
 * These are process tasks only — the catalogue contains NO compliance results
 * (sanctions candidates, PEP details, conflict results, risk scores, reviewer
 * notes, escalation reasons). Client visibility still flows through the 3N
 * leak-proof projection; this module just names the tasks and their friendly
 * labels.
 */

export const CLIENT_ONBOARDING_TASK_TYPES = [
  "QUESTIONNAIRE",
  "IDENTITY_INFORMATION",
  "IDENTITY_VERIFICATION",
  "BENEFICIAL_OWNERSHIP",
  "SOURCE_OF_FUNDS",
  "SOURCE_OF_WEALTH",
  "CLIENT_CARE_DOCUMENTS",
  "E_SIGNATURE",
] as const;
export type ClientOnboardingTaskType = (typeof CLIENT_ONBOARDING_TASK_TYPES)[number];

export const CLIENT_TASK_LABELS: Readonly<Record<ClientOnboardingTaskType, string>> = {
  QUESTIONNAIRE: "Complete your questionnaire",
  IDENTITY_INFORMATION: "Provide your identity information",
  IDENTITY_VERIFICATION: "Verify your identity",
  BENEFICIAL_OWNERSHIP: "Tell us about beneficial ownership",
  SOURCE_OF_FUNDS: "Provide your source of funds",
  SOURCE_OF_WEALTH: "Provide your source of wealth",
  CLIENT_CARE_DOCUMENTS: "Review your client-care documents",
  E_SIGNATURE: "Sign your documents",
};

/** A client-facing per-task status. Coarse and non-confidential. */
export type ClientTaskStatus = "TO_DO" | "IN_PROGRESS" | "SUBMITTED" | "COMPLETE";

export const CLIENT_TASK_STATUS_LABELS: Readonly<Record<ClientTaskStatus, string>> = {
  TO_DO: "To do",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
  COMPLETE: "Complete",
};

export function isClientOnboardingTaskType(value: string): value is ClientOnboardingTaskType {
  return (CLIENT_ONBOARDING_TASK_TYPES as readonly string[]).includes(value);
}

/** The label for a task type, or a safe fallback. */
export function taskLabel(type: string): string {
  return isClientOnboardingTaskType(type) ? CLIENT_TASK_LABELS[type] : "Onboarding task";
}

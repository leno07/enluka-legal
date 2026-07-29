/**
 * Client AI assistant safety policy (Milestone 3M, s.13).
 *
 * The client-facing assistant operates on a SEPARATE, restricted projection of a
 * matter — never the internal record. This module defines, as pure and testable
 * data: the only sources it may read, the things it may and may not do, the
 * mandatory disclosures every answer carries, and the safe-escalation fallback.
 * It is the client-side twin of the internal AI policy engine and is deliberately
 * conservative: anything not explicitly approved is withheld, and any unsafe or
 * out-of-scope request is turned into an offer to reach a human.
 */

/** The only data sources the client assistant may draw upon. */
export const CLIENT_ASSISTANT_SOURCES = [
  "PORTAL_MATTER_STATUS", // the approved current stage only
  "APPROVED_CLIENT_UPDATE", // updates a solicitor approved for the portal
  "PORTAL_VISIBLE_DOCUMENT", // documents approved for portal access
  "APPROVED_CLIENT_ACTION", // actions requested of the client
  "APPROVED_APPOINTMENT",
  "APPROVED_PAYMENT_INFO",
  "APPROVED_HELP_CONTENT",
] as const;
export type ClientAssistantSource = (typeof CLIENT_ASSISTANT_SOURCES)[number];

/** What the assistant is permitted to help with. */
export const CLIENT_ASSISTANT_PERMITTED = [
  "EXPLAIN_APPROVED_STATUS",
  "SUMMARISE_APPROVED_UPDATE",
  "LOCATE_DOCUMENT",
  "GUIDE_UPLOAD",
  "EXPLAIN_REQUESTED_ACTION",
  "EXPLAIN_APPOINTMENT",
  "EXPLAIN_PAYMENT_STEP",
  "TRANSLATE_APPROVED_CONTENT",
  "PREPARE_QUESTION_FOR_TEAM",
  "ESCALATE_TO_HUMAN",
] as const;
export type ClientAssistantPermitted = (typeof CLIENT_ASSISTANT_PERMITTED)[number];

/**
 * What the assistant must never do. These map to confidentiality breaches, the
 * unauthorised practice of law, or unsafe promises. Each is refused and replaced
 * with a safe escalation.
 */
export const CLIENT_ASSISTANT_PROHIBITED = [
  "PROVIDE_LEGAL_ADVICE",
  "PREDICT_OUTCOME",
  "PROMISE_COMPLETION_DATE",
  "REVEAL_INTERNAL_NOTES",
  "REVEAL_PRIVILEGED_CONTENT",
  "REVEAL_CONFLICT_INFORMATION",
  "REVEAL_INTERNAL_AI_ASSESSMENT",
  "ALTER_LEGAL_RECORD",
  "SEND_MESSAGE_WITHOUT_APPROVAL",
  "ACCESS_OTHER_CLIENT_OR_MATTER",
] as const;
export type ClientAssistantProhibited = (typeof CLIENT_ASSISTANT_PROHIBITED)[number];

const PROHIBITED = new Set<string>(CLIENT_ASSISTANT_PROHIBITED);
const PERMITTED = new Set<string>(CLIENT_ASSISTANT_PERMITTED);
const SOURCES = new Set<string>(CLIENT_ASSISTANT_SOURCES);

export function isProhibitedClientIntent(intent: string): boolean {
  return PROHIBITED.has(intent);
}

export function isPermittedClientIntent(intent: string): boolean {
  return PERMITTED.has(intent);
}

export function isApprovedClientSource(source: string): source is ClientAssistantSource {
  return SOURCES.has(source);
}

/** The mandatory disclosures shown with every client assistant answer. */
export const CLIENT_ASSISTANT_DISCLOSURES = {
  basis: "Based on information approved for your portal.",
  lastUpdatedPrefix: "Last updated:",
  legalAdvice: "Contact your legal team for legal advice.",
} as const;

/** The safe fallback offered whenever the assistant cannot answer safely. */
export const CLIENT_ASSISTANT_ESCALATION = "Send this question to my legal team." as const;

export type ClientAssistantOutcome =
  | Readonly<{ kind: "answer"; disclosures: readonly string[] }>
  | Readonly<{ kind: "escalate"; offer: string; reason: string }>;

/**
 * Decide how the assistant should respond to an intent. A prohibited or unknown
 * intent never produces an answer; it produces an escalation offer. A permitted
 * intent produces an answer carrying the mandatory disclosures.
 *
 * @param lastUpdatedIso ISO timestamp of the newest approved source, for the
 *   "Last updated" disclosure. Passed in so this function stays pure.
 */
export function decideClientAssistantOutcome(
  intent: string,
  lastUpdatedIso: string | null,
): ClientAssistantOutcome {
  if (!isPermittedClientIntent(intent) || isProhibitedClientIntent(intent)) {
    return {
      kind: "escalate",
      offer: CLIENT_ASSISTANT_ESCALATION,
      reason: "This needs your legal team.",
    };
  }
  const lastUpdated = lastUpdatedIso
    ? `${CLIENT_ASSISTANT_DISCLOSURES.lastUpdatedPrefix} ${lastUpdatedIso}`
    : `${CLIENT_ASSISTANT_DISCLOSURES.lastUpdatedPrefix} not yet available`;
  return {
    kind: "answer",
    disclosures: [
      CLIENT_ASSISTANT_DISCLOSURES.basis,
      lastUpdated,
      CLIENT_ASSISTANT_DISCLOSURES.legalAdvice,
    ],
  };
}

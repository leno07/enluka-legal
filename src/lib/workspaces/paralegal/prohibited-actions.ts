import type { WorkspaceContext } from "../workspace-context";

/**
 * Paralegal prohibited-action guard (Milestone 3M, s.10).
 *
 * Paralegals do a large amount of governed AI preparation, but a closed set of
 * material legal and financial acts must NEVER be performed by a paralegal
 * autonomously. This module names those acts and provides a guard so a paralegal
 * workspace flow fails closed. It complements — never replaces — the RBAC and AI
 * policy checks the underlying services already enforce.
 *
 * These are workflow acts (things a person triggers), distinct from the AI's own
 * PROHIBITED_AUTONOMOUS_ACTIONS (things the model may never do). A paralegal may
 * PREPARE material that leads to these acts; the act itself is escalated to a
 * solicitor or the appropriate authorised role.
 */
export const PARALEGAL_PROHIBITED_ACTIONS = [
  "CLEAR_CONFLICT",
  "CONFIRM_COURT_DEADLINE",
  "SEND_HIGH_RISK_COMMUNICATION",
  "SUBMIT_FILING",
  "APPROVE_AML",
  "POST_FINANCIAL_ENTRY",
  "MOVE_CLIENT_MONEY",
  "RELEASE_LEGAL_HOLD",
  "DESTROY_DOCUMENT",
  "PROVIDE_FINAL_LEGAL_ADVICE",
] as const;

export type ParalegalProhibitedAction = (typeof PARALEGAL_PROHIBITED_ACTIONS)[number];

const PROHIBITED = new Set<string>(PARALEGAL_PROHIBITED_ACTIONS);

export function isParalegalProhibitedAction(action: string): action is ParalegalProhibitedAction {
  return PROHIBITED.has(action);
}

/**
 * The explicit workflow states a paralegal-prepared item moves through. Nothing a
 * paralegal touches becomes final without a solicitor approval step where the
 * matter requires one.
 */
export const PARALEGAL_WORKFLOW_STATES = [
  "AI_PREPARED",
  "PARALEGAL_REVIEWED",
  "SOLICITOR_APPROVAL_REQUIRED",
  "APPROVED",
  "REJECTED",
  "EXECUTED",
] as const;

export type ParalegalWorkflowState = (typeof PARALEGAL_WORKFLOW_STATES)[number];

export type GuardResult = Readonly<{ allowed: boolean; escalate: boolean; reason: string }>;

/**
 * Guard a workflow action for the current workspace. If the action is on the
 * prohibited list and the workspace is a paralegal (lacks the entitling
 * capability), it is refused and marked for escalation. Non-prohibited actions
 * still flow through the ordinary capability and RBAC checks elsewhere.
 */
export function guardParalegalAction(
  context: WorkspaceContext,
  action: string,
): GuardResult {
  if (!isParalegalProhibitedAction(action)) {
    return { allowed: true, escalate: false, reason: "Action is not restricted for paralegals." };
  }

  // Map each prohibited act to the capability that WOULD entitle a senior person
  // to perform it. A paralegal holds none of these, so the guard escalates.
  const entitlingCapability = entitlementFor(action);
  if (entitlingCapability && context.has(entitlingCapability)) {
    return { allowed: true, escalate: false, reason: "Workspace is entitled to perform this action." };
  }

  return {
    allowed: false,
    escalate: true,
    reason: "This action must be approved by a solicitor or the authorised role.",
  };
}

function entitlementFor(action: ParalegalProhibitedAction) {
  switch (action) {
    case "CONFIRM_COURT_DEADLINE":
    case "SEND_HIGH_RISK_COMMUNICATION":
    case "PROVIDE_FINAL_LEGAL_ADVICE":
      return "ai.reviewHighRisk" as const; // held by SOLICITOR / PRACTICE_ADMIN, not PARALEGAL
    case "POST_FINANCIAL_ENTRY":
    case "MOVE_CLIENT_MONEY":
      return "finance.operations" as const;
    case "RELEASE_LEGAL_HOLD":
      return "matter.legalHoldAuthority" as const;
    // Conflict clearance, AML approval, filing submission and document destruction
    // are prohibited autonomous acts with no workspace capability that grants them
    // here; they always escalate through the governed workflow (3N and beyond).
    case "CLEAR_CONFLICT":
    case "APPROVE_AML":
    case "SUBMIT_FILING":
    case "DESTROY_DOCUMENT":
      return null;
  }
}

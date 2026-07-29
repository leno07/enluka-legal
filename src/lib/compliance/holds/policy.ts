import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

/**
 * Compliance operational holds (Milestone 3O, s.7).
 *
 * Policy-controlled holds that can prevent operational actions (matter opening,
 * engagement completion, funds receipt, client-money movement, selected external
 * communications). Which controls a hold applies is a FIRM-APPROVED policy
 * definition, not a universal legal rule hard-coded here — a firm supplies its own
 * mapping. Releasing a hold always requires an authorised review with a reason and
 * is audited. Pure and testable; the DB/audit wiring lives in the service layer.
 */

export type ComplianceHoldType =
  | "ONBOARDING_INCOMPLETE"
  | "SANCTIONS_REVIEW_REQUIRED"
  | "AML_REVIEW_REQUIRED"
  | "SOURCE_OF_FUNDS_REQUIRED"
  | "COMPLIANCE_ESCALATED";

export type OperationalControl =
  | "MATTER_OPENING"
  | "ENGAGEMENT_COMPLETION"
  | "FUNDS_RECEIPT"
  | "CLIENT_MONEY_MOVEMENT"
  | "EXTERNAL_COMMUNICATION";

/** A firm-approved policy: which controls each hold type blocks. */
export type HoldPolicyDefinition = Readonly<Record<ComplianceHoldType, readonly OperationalControl[]>>;

/**
 * A conservative DEFAULT policy a firm may adopt or override. It is an EXAMPLE
 * approved policy, not a universal legal rule: a firm defines its own mapping.
 */
export const DEFAULT_HOLD_POLICY: HoldPolicyDefinition = {
  ONBOARDING_INCOMPLETE: ["MATTER_OPENING", "ENGAGEMENT_COMPLETION"],
  SANCTIONS_REVIEW_REQUIRED: ["MATTER_OPENING", "ENGAGEMENT_COMPLETION", "FUNDS_RECEIPT", "CLIENT_MONEY_MOVEMENT", "EXTERNAL_COMMUNICATION"],
  AML_REVIEW_REQUIRED: ["MATTER_OPENING", "ENGAGEMENT_COMPLETION", "FUNDS_RECEIPT"],
  SOURCE_OF_FUNDS_REQUIRED: ["FUNDS_RECEIPT", "CLIENT_MONEY_MOVEMENT"],
  COMPLIANCE_ESCALATED: ["MATTER_OPENING", "ENGAGEMENT_COMPLETION", "FUNDS_RECEIPT", "CLIENT_MONEY_MOVEMENT", "EXTERNAL_COMMUNICATION"],
};

export interface ActiveHold {
  type: ComplianceHoldType;
}

/** The set of controls blocked by the currently active holds under a policy. */
export function blockedControls(
  activeHolds: readonly ActiveHold[],
  policy: HoldPolicyDefinition = DEFAULT_HOLD_POLICY,
): Set<OperationalControl> {
  const blocked = new Set<OperationalControl>();
  for (const hold of activeHolds) {
    for (const control of policy[hold.type] ?? []) blocked.add(control);
  }
  return blocked;
}

export interface ControlDecision {
  allowed: boolean;
  blockingHolds: ComplianceHoldType[];
  reason: string;
}

/** Whether an operational action is permitted given the active holds and policy. */
export function evaluateControl(
  control: OperationalControl,
  activeHolds: readonly ActiveHold[],
  policy: HoldPolicyDefinition = DEFAULT_HOLD_POLICY,
): ControlDecision {
  const blocking = activeHolds.filter((h) => (policy[h.type] ?? []).includes(control)).map((h) => h.type);
  if (blocking.length > 0) {
    return { allowed: false, blockingHolds: blocking, reason: `Blocked by an active compliance hold: ${blocking.join(", ")}.` };
  }
  return { allowed: true, blockingHolds: [], reason: "No active hold blocks this action." };
}

export type HoldReleaseRequest = Readonly<{
  context: WorkspaceContext;
  reason?: string;
  humanInitiated: boolean;
}>;

export type HoldReleaseCheck = Readonly<{ allowed: boolean; code: "OK" | "NOT_ENTITLED" | "REASON_REQUIRED" | "NOT_HUMAN"; reason: string }>;

/**
 * Gate a hold release. Fails closed unless a human with the record-decisions
 * capability supplies a reason. The actual release + audit is performed by the
 * service layer using this decision.
 */
export function evaluateHoldRelease(request: HoldReleaseRequest): HoldReleaseCheck {
  if (!request.humanInitiated) {
    return { allowed: false, code: "NOT_HUMAN", reason: "Only an authorised human may release a hold." };
  }
  if (!request.context.has("compliance.recordDecisions")) {
    return { allowed: false, code: "NOT_ENTITLED", reason: "You are not authorised to release a compliance hold." };
  }
  if (!request.reason || request.reason.trim().length === 0) {
    return { allowed: false, code: "REASON_REQUIRED", reason: "A release reason is required." };
  }
  return { allowed: true, code: "OK", reason: "The hold may be released." };
}

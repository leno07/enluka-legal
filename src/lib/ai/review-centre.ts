import type { AiRiskLevel, AiTask } from "./contracts";
import { evaluateAiPolicy } from "./policy-engine";
import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";

/**
 * AI Review Centre policy (Milestone 3M, s.16).
 *
 * The Review Centre is where a human decides the fate of governed AI output. This
 * module holds the PURE approval rules so they can be tested exhaustively and
 * reused by both the API route and the view model. It does not touch the database
 * and it does not itself approve anything — it answers "may this person approve
 * this output, and what must accompany the approval".
 *
 * Governing rules (Constitution s.10, s.16; priorities 4 and 7):
 *  - A person may only approve output whose risk their workspace is entitled to
 *    review (standard vs high-risk).
 *  - HIGH-risk approval additionally requires an explicit approval reason and a
 *    confirmation that the evidence was reviewed.
 *  - Bulk approval is PROHIBITED for high-risk output.
 *  - The model never approves; this only ever gates a human decision.
 */

export type ReviewState = "REVIEW_REQUIRED" | "APPROVED" | "REJECTED" | "NOT_REQUIRED";

/** The risk classification for a task, taken from the single policy source. */
export function taskRisk(task: AiTask): AiRiskLevel {
  // Risk is fixed per task in the policy rules and is returned regardless of role.
  return evaluateAiPolicy({ task, role: "ADMIN" }).risk;
}

export function isHighRiskTask(task: AiTask): boolean {
  return taskRisk(task) === "HIGH";
}

/** Whether a whole set of items may be approved in one bulk action. */
export function canBulkApprove(tasks: readonly AiTask[]): boolean {
  // A single high-risk item anywhere in the selection forbids bulk approval.
  return !tasks.some(isHighRiskTask);
}

export type ApprovalRequest = Readonly<{
  context: WorkspaceContext;
  task: AiTask;
  /** A non-empty reason supplied by the reviewer (required for high-risk). */
  approvalReason?: string;
  /** The reviewer has confirmed they opened and reviewed the evidence. */
  evidenceReviewed?: boolean;
}>;

export type ApprovalDecision = Readonly<{
  allowed: boolean;
  /** Stable machine code for the outcome. */
  code:
    | "OK"
    | "NOT_ENTITLED"
    | "REASON_REQUIRED"
    | "EVIDENCE_REVIEW_REQUIRED";
  /** Human-readable explanation. */
  reason: string;
  risk: AiRiskLevel;
  /** Requirements the UI must enforce for this task's risk. */
  requiresApprovalReason: boolean;
  requiresEvidenceReview: boolean;
}>;

/**
 * Evaluate whether the workspace may approve a single AI output, and whether the
 * approval is properly accompanied. Fails closed on every missing requirement.
 */
export function evaluateApproval(request: ApprovalRequest): ApprovalDecision {
  const risk = taskRisk(request.task);
  const highRisk = risk === "HIGH";
  const requiresApprovalReason = highRisk;
  const requiresEvidenceReview = highRisk;

  const base = { risk, requiresApprovalReason, requiresEvidenceReview } as const;

  // Entitlement: high-risk needs the high-risk review capability; everything else
  // needs the standard review capability.
  const entitled = highRisk
    ? request.context.has("ai.reviewHighRisk")
    : request.context.has("ai.reviewStandard");
  if (!entitled) {
    return {
      ...base,
      allowed: false,
      code: "NOT_ENTITLED",
      reason: highRisk
        ? "High-risk AI output can only be approved by a senior reviewer."
        : "Your workspace cannot approve AI output.",
    };
  }

  if (highRisk) {
    if (!request.approvalReason || request.approvalReason.trim().length === 0) {
      return { ...base, allowed: false, code: "REASON_REQUIRED", reason: "An approval reason is required for high-risk output." };
    }
    if (request.evidenceReviewed !== true) {
      return { ...base, allowed: false, code: "EVIDENCE_REVIEW_REQUIRED", reason: "You must review the evidence before approving high-risk output." };
    }
  }

  return { ...base, allowed: true, code: "OK", reason: "Approval is permitted." };
}

/**
 * Filters the Review Centre accepts. Every field is optional; unknown values are
 * simply ignored by the query builder. Filtering is a convenience, never a
 * security boundary — the underlying query is always firm-scoped.
 */
export type ReviewCentreFilter = Readonly<{
  risk?: AiRiskLevel;
  task?: AiTask;
  matterId?: string;
  reviewerId?: string;
  state?: ReviewState;
  provider?: string;
  promptVersion?: number;
  /** Items older than this many hours (for the "age" filter). */
  olderThanHours?: number;
}>;

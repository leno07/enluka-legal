/**
 * Shared presentation types for governed AI results (Milestone 3M, s.7).
 *
 * Every AI result surfaced anywhere in LexSuite carries the SAME governance
 * metadata, so the interface can never quietly present model output as if it were
 * a firm decision. This module holds the shared type and the human labels the
 * components render. It exposes provenance only — never system prompts, provider
 * secrets, raw model parameters or confidential telemetry.
 */

export type AiRiskLevel = "LOW" | "MEDIUM" | "HIGH" | "PROHIBITED";
export type AiReviewState = "NOT_REQUIRED" | "REVIEW_REQUIRED" | "APPROVED" | "REJECTED";
export type AiExecutionState = "NOT_EXECUTED" | "PENDING" | "EXECUTED";

/** The mandatory metadata shown with every AI result (s.7). */
export interface AiResultMeta {
  /** Machine task type, e.g. "DEADLINE_CANDIDATE". */
  task: string;
  /** Human task label, e.g. "Deadline candidate". */
  taskLabel: string;
  risk: AiRiskLevel;
  reviewState: AiReviewState;
  /** Model/provider display name, e.g. "Balanced (private)". Never a raw model id. */
  providerDisplayName: string;
  promptVersion: number;
  /** ISO timestamp the result was generated. */
  generatedAt: string;
  evidenceAvailable: boolean;
  /** The role/persona that must review this, e.g. "Senior reviewer". */
  requiredReviewer: string;
  executionState: AiExecutionState;
}

export const RISK_LABELS: Readonly<Record<AiRiskLevel, string>> = {
  LOW: "Low risk",
  MEDIUM: "Medium risk",
  HIGH: "High risk",
  PROHIBITED: "Prohibited",
};

export const REVIEW_STATE_LABELS: Readonly<Record<AiReviewState, string>> = {
  NOT_REQUIRED: "No review required",
  REVIEW_REQUIRED: "Awaiting human review",
  APPROVED: "Approved by a person",
  REJECTED: "Rejected",
};

export const EXECUTION_STATE_LABELS: Readonly<Record<AiExecutionState, string>> = {
  NOT_EXECUTED: "Not actioned",
  PENDING: "Action pending",
  EXECUTED: "Actioned",
};

/** The standing warning shown on every AI result. */
export const HUMAN_VERIFICATION_WARNING =
  "AI-generated. Verify against the cited sources before you rely on it.";

/** Badge variant per risk level, so risk is never conveyed by colour alone. */
export function riskBadgeVariant(risk: AiRiskLevel): "secondary" | "outline" | "destructive" {
  if (risk === "HIGH" || risk === "PROHIBITED") return "destructive";
  if (risk === "MEDIUM") return "outline";
  return "secondary";
}

import type { TenantContext } from "@/lib/tenant-context";

/**
 * Core AI contracts for Private Matter AI (Milestone 3A). These mirror the
 * Prisma AI enums but stay decoupled so the domain never depends on the model
 * provider. The model NEVER writes to domain tables; it only produces artifacts
 * that a human reviews.
 */

export type AiRiskLevel = "LOW" | "MEDIUM" | "HIGH" | "PROHIBITED";

export type AiTask =
  | "MATTER_SUMMARY"
  | "DOCUMENT_SUMMARY"
  | "MATTER_QUESTION"
  | "CLIENT_UPDATE_DRAFT"
  | "CHRONOLOGY_PROPOSAL"
  | "DEADLINE_CANDIDATE"
  | "BILLING_PROPOSAL"
  | "CONFLICT_PARTIES";

export type AiReviewState = "NOT_REQUIRED" | "REVIEW_REQUIRED" | "APPROVED" | "REJECTED";

/** A citation the model may only make against a document version already in scope. */
export type SourceCitation = Readonly<{
  documentId: string;
  documentVersionId: string;
  sourceTitle: string;
  locator: string;
  excerpt?: string;
}>;

/** A permission-filtered context chunk. Only authorised, firm-scoped text reaches the model. */
export type AiContextChunk = Readonly<{
  id: string;
  firmId: string;
  matterId: string;
  documentId: string;
  documentVersionId: string;
  title: string;
  locator: string;
  text: string;
}>;

export type AiModelRequest<TInput> = Readonly<{
  task: AiTask;
  promptKey: string;
  promptVersion: number;
  /** Logical, approved model key (e.g. "balanced-private"), never a raw provider model id from the client. */
  modelKey: string;
  tenant: TenantContext;
  input: TInput;
  context: readonly AiContextChunk[];
  maxOutputTokens: number;
  timeoutMs: number;
}>;

export type AiModelResponse<TOutput> = Readonly<{
  provider: string;
  model: string;
  output: TOutput;
  citations: readonly SourceCitation[];
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  providerRequestId?: string;
}>;

export type AiPolicyDecision = Readonly<{
  allowed: boolean;
  risk: AiRiskLevel;
  permittedModels: readonly string[];
  maximumContextCharacters: number;
  maximumOutputTokens: number;
  humanReview: AiReviewState;
  artifactRetentionDays: number;
  allowSave: boolean;
  allowActionProposal: boolean;
  auditEvent: string;
  reason: string;
}>;

/**
 * Tasks the AI may NEVER perform autonomously. Kept explicit so the policy layer
 * and reviewers share one definition. These map to material legal/financial acts
 * that require a human and an ordinary application service, never the model.
 */
export const PROHIBITED_AUTONOMOUS_ACTIONS = [
  "MOVE_CLIENT_MONEY",
  "POST_LEDGER",
  "CLEAR_CONFLICT",
  "APPROVE_AML_KYC",
  "SUBMIT_FILING",
  "DESTROY_DOCUMENT",
  "CHANGE_CONSENT",
  "SEND_EXTERNAL_ADVICE",
  "CREATE_DEADLINE",
] as const;

export type ProhibitedAutonomousAction = (typeof PROHIBITED_AUTONOMOUS_ACTIONS)[number];

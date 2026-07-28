import type { Role } from "@prisma/client";
import type { AiPolicyDecision, AiTask } from "./contracts";

/**
 * AI policy engine. Classifies each task by risk and returns the controls that
 * govern it: approved models, context/output limits, retention, whether it may
 * be saved or proposed as an action, and whether human review is required.
 *
 * Roles use the repository's own Role enum. CLIENT is never authorised for
 * internal AI tasks. HIGH-risk tasks (deadline candidate, billing proposal) are
 * restricted to senior roles and always require human review. The model can only
 * ever PROPOSE these; it never performs the underlying legal or financial act.
 */

// Everyone internal (excludes CLIENT).
const INTERNAL: readonly Role[] = [
  "PARALEGAL",
  "TRAINEE",
  "SOLICITOR",
  "SENIOR_SOLICITOR",
  "SUPERVISOR",
  "PARTNER",
  "COLP",
  "ADMIN",
];

const LEGAL_PROFESSIONALS: readonly Role[] = INTERNAL;

const SENIOR_REVIEWERS: readonly Role[] = [
  "SOLICITOR",
  "SENIOR_SOLICITOR",
  "SUPERVISOR",
  "PARTNER",
  "COLP",
  "ADMIN",
];

const FINANCE_CAPABLE: readonly Role[] = [
  "SOLICITOR",
  "SENIOR_SOLICITOR",
  "SUPERVISOR",
  "PARTNER",
  "COLP",
  "ADMIN",
];

export type PolicyInput = Readonly<{
  task: AiTask;
  role: Role;
  requestedModel?: string;
}>;

type PolicyRule = Readonly<{
  roles: readonly Role[];
  decision: Omit<AiPolicyDecision, "allowed" | "reason">;
}>;

const RULES: Readonly<Record<AiTask, PolicyRule>> = {
  MATTER_SUMMARY: {
    roles: INTERNAL,
    decision: {
      risk: "LOW",
      permittedModels: ["balanced-private", "fast-private"],
      maximumContextCharacters: 80_000,
      maximumOutputTokens: 1_500,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 90,
      allowSave: true,
      allowActionProposal: false,
      auditEvent: "ai.matter-summary.generated",
    },
  },
  DOCUMENT_SUMMARY: {
    roles: LEGAL_PROFESSIONALS,
    decision: {
      risk: "LOW",
      permittedModels: ["balanced-private"],
      maximumContextCharacters: 120_000,
      maximumOutputTokens: 2_000,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 90,
      allowSave: true,
      allowActionProposal: false,
      auditEvent: "ai.document-summary.generated",
    },
  },
  MATTER_QUESTION: {
    roles: INTERNAL,
    decision: {
      risk: "LOW",
      permittedModels: ["balanced-private", "fast-private"],
      maximumContextCharacters: 60_000,
      maximumOutputTokens: 1_200,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 30,
      allowSave: true,
      allowActionProposal: false,
      auditEvent: "ai.matter-question.answered",
    },
  },
  CLIENT_UPDATE_DRAFT: {
    roles: SENIOR_REVIEWERS,
    decision: {
      risk: "MEDIUM",
      permittedModels: ["balanced-private"],
      maximumContextCharacters: 60_000,
      maximumOutputTokens: 1_500,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 90,
      allowSave: true,
      allowActionProposal: true,
      auditEvent: "ai.client-update-draft.generated",
    },
  },
  CHRONOLOGY_PROPOSAL: {
    roles: LEGAL_PROFESSIONALS,
    decision: {
      risk: "MEDIUM",
      permittedModels: ["balanced-private"],
      maximumContextCharacters: 150_000,
      maximumOutputTokens: 3_000,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 180,
      allowSave: true,
      allowActionProposal: true,
      auditEvent: "ai.chronology-proposal.generated",
    },
  },
  DEADLINE_CANDIDATE: {
    roles: SENIOR_REVIEWERS,
    decision: {
      risk: "HIGH",
      permittedModels: ["high-accuracy-private"],
      maximumContextCharacters: 100_000,
      maximumOutputTokens: 2_000,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 365,
      allowSave: true,
      allowActionProposal: true,
      auditEvent: "ai.deadline-candidate.generated",
    },
  },
  BILLING_PROPOSAL: {
    roles: FINANCE_CAPABLE,
    decision: {
      risk: "HIGH",
      permittedModels: ["balanced-private"],
      maximumContextCharacters: 40_000,
      maximumOutputTokens: 1_000,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 180,
      allowSave: true,
      allowActionProposal: true,
      auditEvent: "ai.billing-proposal.generated",
    },
  },
  CONFLICT_PARTIES: {
    // The AI only EXTRACTS candidate party names for a deterministic conflict
    // search. It never clears a conflict (a prohibited autonomous action).
    roles: INTERNAL,
    decision: {
      risk: "LOW",
      permittedModels: ["balanced-private", "fast-private"],
      maximumContextCharacters: 40_000,
      maximumOutputTokens: 1_000,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 30,
      allowSave: true,
      allowActionProposal: false,
      auditEvent: "ai.conflict-parties.extracted",
    },
  },
};

/**
 * Retention period (days) for a task's artifacts, independent of role. Used by the
 * retention job to purge expired AI content. An unknown task returns 0 (purge now).
 */
export function retentionDaysForTask(task: AiTask): number {
  return RULES[task]?.decision.artifactRetentionDays ?? 0;
}

/** All AI tasks that have a policy rule (for iterating the retention job). */
export function allPolicyTasks(): AiTask[] {
  return Object.keys(RULES) as AiTask[];
}

export function evaluateAiPolicy(input: PolicyInput): AiPolicyDecision {
  const rule = RULES[input.task];
  if (!rule) {
    // Unknown task fails closed.
    return {
      allowed: false,
      risk: "PROHIBITED",
      permittedModels: [],
      maximumContextCharacters: 0,
      maximumOutputTokens: 0,
      humanReview: "REVIEW_REQUIRED",
      artifactRetentionDays: 0,
      allowSave: false,
      allowActionProposal: false,
      auditEvent: "ai.unknown-task.denied",
      reason: "Unknown AI task.",
    };
  }

  const roleAllowed = input.role !== "CLIENT" && rule.roles.includes(input.role);
  if (!roleAllowed) {
    return { ...rule.decision, allowed: false, reason: "The current role is not authorised for this AI task." };
  }

  const modelAllowed = input.requestedModel
    ? rule.decision.permittedModels.includes(input.requestedModel)
    : true;
  if (!modelAllowed) {
    return { ...rule.decision, allowed: false, reason: "The requested model is not approved for this task." };
  }

  return { ...rule.decision, allowed: true, reason: "Task is permitted subject to the returned controls." };
}

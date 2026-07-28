import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { evaluateAiPolicy } from "./policy-engine";
import { extractGeneratedText } from "./content-safety";
import { createMatterNote } from "./matter-note-service";
import type { AiTask } from "./contracts";

/**
 * Governed action execution (Milestone 3E). Completes the pack's pipeline:
 * human review -> ordinary application service -> audit. A reviewer may ACCEPT an
 * already-APPROVED AI artifact, and an ordinary, human-triggered service performs
 * a SAFE, allow-listed effect. The model never executes anything.
 *
 * SAFETY: only actions on the allow-list are possible. Prohibited autonomous
 * actions (create a deadline, move money, post a ledger, submit a filing, destroy
 * a document, clear a conflict, change consent, send external advice) have NO
 * implementation here and are structurally impossible — an unknown or prohibited
 * action type is refused. The only 3E action is saving the approved output as a
 * matter note.
 */
export const SAFE_ACTIONS = ["SAVE_AS_MATTER_NOTE"] as const;
export type SafeActionType = (typeof SAFE_ACTIONS)[number];

export function isSafeAction(actionType: string): actionType is SafeActionType {
  return (SAFE_ACTIONS as readonly string[]).includes(actionType);
}

export interface ActionExecutorDeps {
  db: PrismaClient;
  audit?: (e: {
    firmId: string;
    userId: string;
    artifactId: string;
    actionType: SafeActionType;
    resultId: string;
  }) => Promise<void>;
}

export type AcceptArtifactInput = Readonly<{
  tenant: TenantContext;
  artifactId: string;
  actionType: string;
}>;

export type AcceptArtifactResult = Readonly<{ actionType: SafeActionType; resultId: string }>;

export async function acceptArtifactAction(
  deps: ActionExecutorDeps,
  input: AcceptArtifactInput,
): Promise<Result<AcceptArtifactResult, AiError>> {
  const { tenant } = input;

  // Only allow-listed actions are ever possible. This refuses unknown AND
  // prohibited action types before anything else happens.
  if (!isSafeAction(input.actionType)) {
    return failure(aiError("FORBIDDEN", "That action is not permitted for AI output."));
  }

  const artifact = await deps.db.aiArtifact.findFirst({
    where: { id: input.artifactId, firmId: tenant.firmId },
    select: { id: true, task: true, reviewState: true, content: true, run: { select: { matterId: true } } },
  });
  if (!artifact || !artifact.run) {
    return failure(aiError("NOT_FOUND", "AI artifact is not available."));
  }

  // Must be reviewed and approved by a human first.
  if (artifact.reviewState !== "APPROVED") {
    return failure(aiError("CONFLICT", "This AI result must be approved before it can be actioned."));
  }

  // The task's policy must permit an action proposal at all.
  const policy = evaluateAiPolicy({ task: artifact.task as AiTask, role: tenant.role });
  if (!policy.allowActionProposal) {
    return failure(aiError("FORBIDDEN", "This kind of AI result cannot be turned into an action."));
  }

  const matterId = artifact.run.matterId;
  if (!matterId) {
    return failure(aiError("INVALID_INPUT", "The AI result is not linked to a matter."));
  }

  // Dispatch the safe action (only one exists in 3E).
  if (input.actionType === "SAVE_AS_MATTER_NOTE") {
    const body = extractGeneratedText(artifact.content).trim();
    if (body.length === 0) {
      return failure(aiError("INVALID_INPUT", "There is no content to save as a note."));
    }
    const note = await createMatterNote(deps.db, tenant, {
      matterId,
      body,
      source: "AI_DERIVED",
      aiArtifactId: artifact.id,
    });
    if (!note) {
      return failure(aiError("NOT_FOUND", "The matter is not available."));
    }
    await deps.audit?.({
      firmId: tenant.firmId,
      userId: tenant.userId,
      artifactId: artifact.id,
      actionType: "SAVE_AS_MATTER_NOTE",
      resultId: note.id,
    });
    return success({ actionType: "SAVE_AS_MATTER_NOTE", resultId: note.id });
  }

  // Unreachable: the allow-list check above guarantees a handled action.
  return failure(aiError("FORBIDDEN", "That action is not permitted for AI output."));
}

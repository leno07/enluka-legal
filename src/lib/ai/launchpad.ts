import type { PrismaClient } from "@prisma/client";
import type { Role } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { evaluateAiPolicy } from "./policy-engine";
import { listPrompts } from "./prompt-registry";
import { isAiKillSwitchEngaged, isAnthropicConfigured } from "./model-catalogue";
import type { AiTask } from "./contracts";

/**
 * Governed AI Launchpad state for a surface (a page). It surfaces suggested,
 * permitted tasks — never an unrestricted chatbot — plus recent artifacts,
 * pending-review count, provider availability, firm policy posture and the
 * privacy/human-verification wording. When the kill switch is engaged it returns
 * an explicit disabled state.
 */
export type LaunchpadSuggestion = Readonly<{
  task: AiTask;
  promptKey: string;
  label: string;
  risk: string;
  executable: boolean;
  humanReviewRequired: boolean;
}>;

export type LaunchpadState = Readonly<{
  disabled: boolean;
  disabledReason?: string;
  providerAvailable: boolean;
  suggestions: readonly LaunchpadSuggestion[];
  recentArtifacts: ReadonlyArray<{
    id: string;
    task: string;
    reviewState: string;
    createdAt: string;
    runId: string;
  }>;
  pendingReviewCount: number;
  privacyNote: string;
}>;

const SURFACE_TASKS: Record<string, readonly { task: AiTask; promptKey: string; label: string }[]> = {
  matter: [
    { task: "MATTER_SUMMARY", promptKey: "matter_summary_v1", label: "Summarise this matter from its sources" },
    { task: "MATTER_QUESTION", promptKey: "matter_questions_v1", label: "Ask a question about this matter" },
    { task: "CLIENT_UPDATE_DRAFT", promptKey: "client_update_draft_v1", label: "Draft a client update" },
  ],
  default: [
    { task: "MATTER_SUMMARY", promptKey: "matter_summary_v1", label: "Summarise a matter from its sources" },
  ],
};

const PRIVACY_NOTE =
  "AI output is generated from your firm's permission-filtered sources, is always source-linked, and must be verified by a person before it is relied on or acted upon. The model never takes action on your behalf.";

export async function buildLaunchpadState(
  db: PrismaClient,
  tenant: TenantContext,
  surface: { name: string; matterId?: string },
): Promise<LaunchpadState> {
  if (isAiKillSwitchEngaged()) {
    return {
      disabled: true,
      disabledReason: "AI is temporarily disabled by an administrator.",
      providerAvailable: false,
      suggestions: [],
      recentArtifacts: [],
      pendingReviewCount: 0,
      privacyNote: PRIVACY_NOTE,
    };
  }

  const templates = SURFACE_TASKS[surface.name] ?? SURFACE_TASKS.default;
  const prompts = new Map(listPrompts().map((p) => [p.key, p]));

  const suggestions: LaunchpadSuggestion[] = [];
  for (const t of templates) {
    const policy = evaluateAiPolicy({ task: t.task, role: tenant.role as Role });
    if (!policy.allowed) continue;
    suggestions.push({
      task: t.task,
      promptKey: t.promptKey,
      label: t.label,
      risk: policy.risk,
      executable: prompts.get(t.promptKey)?.executable ?? false,
      humanReviewRequired: policy.humanReview === "REVIEW_REQUIRED",
    });
  }

  const [recent, pendingReviewCount] = await Promise.all([
    db.aiArtifact.findMany({
      where: { firmId: tenant.firmId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, task: true, reviewState: true, createdAt: true, runId: true },
    }),
    db.aiArtifact.count({ where: { firmId: tenant.firmId, reviewState: "REVIEW_REQUIRED" } }),
  ]);

  return {
    disabled: false,
    providerAvailable: isAnthropicConfigured(),
    suggestions,
    recentArtifacts: recent.map((a) => ({
      id: a.id,
      task: a.task,
      reviewState: a.reviewState,
      createdAt: a.createdAt.toISOString(),
      runId: a.runId,
    })),
    pendingReviewCount,
    privacyNote: PRIVACY_NOTE,
  };
}

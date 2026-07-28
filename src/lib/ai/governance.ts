import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { APPROVED_MODELS, isAiKillSwitchEngaged, isAnthropicConfigured } from "./model-catalogue";
import { resolveProviderMode } from "./gateway-factory";
import { getRetentionPosture } from "./retention-service";
import { listPromptSummaries } from "./prompt-registry";
import { isFeatureEnabled, type FeatureFlagKey } from "@/lib/feature-flags";

const AI_FLAGS: readonly FeatureFlagKey[] = [
  "private_matter_ai",
  "ai_launchpad",
  "ai_matter_copilot",
  "ai_document_intelligence",
  "ai_actions",
  "ai_intake",
  "ai_billing",
  "ai_firm_intelligence",
];

export type GovernanceView = Readonly<{
  killSwitchEngaged: boolean;
  providerAvailable: boolean;
  providerMode: "fake" | "live";
  featureStates: ReadonlyArray<{ key: string; enabled: boolean }>;
  approvedModels: ReadonlyArray<{ modelKey: string; displayName: string; provider: string }>;
  prompts: ReturnType<typeof listPromptSummaries>;
  usage: { totalRuns: number; totalInputTokens: number; totalOutputTokens: number };
  index: { chunks: number; documentVersions: number };
  retention: { retainedArtifacts: number; retainedChunks: number; oldestArtifactAt: string | null };
  reviewStates: ReadonlyArray<{ state: string; count: number }>;
  runStatuses: ReadonlyArray<{ status: string; count: number }>;
  recentIncidents: ReadonlyArray<{ type: string; severity: string; detail: string; createdAt: string }>;
}>;

/**
 * Read-only AI Governance view, firm-scoped. Exposes no secrets, no confidential
 * prompts (only summaries) and no client content — only governance posture.
 */
export async function buildGovernanceView(
  db: PrismaClient,
  tenant: TenantContext,
): Promise<GovernanceView> {
  const [runStatusGroups, reviewGroups, usageAgg, incidents, chunkCount, indexedVersions] = await Promise.all([
    db.aiRun.groupBy({
      by: ["status"],
      where: { firmId: tenant.firmId },
      _count: { _all: true },
    }),
    db.aiArtifact.groupBy({
      by: ["reviewState"],
      where: { firmId: tenant.firmId },
      _count: { _all: true },
    }),
    db.aiUsage.aggregate({
      where: { firmId: tenant.firmId },
      _sum: { inputTokens: true, outputTokens: true },
      _count: { _all: true },
    }),
    db.aiIncident.findMany({
      where: { firmId: tenant.firmId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { type: true, severity: true, detail: true, createdAt: true },
    }),
    db.aiDocumentChunk.count({ where: { firmId: tenant.firmId } }),
    db.aiDocumentChunk.findMany({
      where: { firmId: tenant.firmId },
      distinct: ["documentVersionId"],
      select: { documentVersionId: true },
    }),
  ]);

  return {
    killSwitchEngaged: isAiKillSwitchEngaged(),
    providerAvailable: isAnthropicConfigured(),
    providerMode: resolveProviderMode(),
    featureStates: AI_FLAGS.map((key) => ({ key, enabled: isFeatureEnabled(key, tenant) })),
    approvedModels: APPROVED_MODELS.map((m) => ({
      modelKey: m.modelKey,
      displayName: m.displayName,
      provider: m.providerKey,
    })),
    prompts: listPromptSummaries(),
    usage: {
      totalRuns: usageAgg._count._all,
      totalInputTokens: usageAgg._sum.inputTokens ?? 0,
      totalOutputTokens: usageAgg._sum.outputTokens ?? 0,
    },
    index: { chunks: chunkCount, documentVersions: indexedVersions.length },
    retention: await getRetentionPosture(db, tenant),
    reviewStates: reviewGroups.map((g) => ({ state: g.reviewState, count: g._count._all })),
    runStatuses: runStatusGroups.map((g) => ({ status: g.status, count: g._count._all })),
    recentIncidents: incidents.map((i) => ({
      type: i.type,
      severity: i.severity,
      detail: i.detail,
      createdAt: i.createdAt.toISOString(),
    })),
  };
}

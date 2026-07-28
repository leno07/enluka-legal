import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { allPolicyTasks, retentionDaysForTask } from "./policy-engine";

/**
 * AI data retention and confidentiality controls (Milestone 3F). Enforces the
 * per-task artifact retention set by policy, and purges indexed source content
 * when its scope changes (a matter is archived, a document version withdrawn).
 *
 * DATA MINIMISATION: expiry deletes the CONTENT-bearing records (the artifact
 * content and its citation excerpts). Non-content telemetry (the run and usage
 * rows) is retained so governance metrics survive, but carries no client content.
 * All matter/version purges are firm-scoped via the trusted TenantContext.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type RetentionSummary = Readonly<{
  purgedArtifacts: number;
  byTask: ReadonlyArray<{ task: string; retentionDays: number; purged: number }>;
}>;

/**
 * Purge AI artifacts (and their citations) whose per-task retention has elapsed.
 * System-wide (used by the scheduled job); each artifact is firm-owned so this
 * never crosses a tenant boundary. Runs/usage telemetry is left intact.
 */
export async function purgeExpiredArtifacts(
  db: PrismaClient,
  now: Date,
): Promise<RetentionSummary> {
  const byTask: { task: string; retentionDays: number; purged: number }[] = [];
  let total = 0;

  for (const task of allPolicyTasks()) {
    const retentionDays = retentionDaysForTask(task);
    const cutoff = new Date(now.getTime() - retentionDays * DAY_MS);
    // Deleting the artifact cascades to its citations (content-bearing records).
    const result = await db.aiArtifact.deleteMany({ where: { task, createdAt: { lt: cutoff } } });
    byTask.push({ task, retentionDays, purged: result.count });
    total += result.count;
  }

  return { purgedArtifacts: total, byTask };
}

export type MatterPurgeSummary = Readonly<{ chunks: number; artifacts: number }>;

/**
 * Purge a matter's AI data within the caller's firm: indexed chunks (source text)
 * and artifacts (derived content + citations). Use when a matter is archived or a
 * client asks for their matter's AI data to be removed. Firm-scoped.
 */
export async function purgeMatterAiData(
  db: PrismaClient,
  tenant: TenantContext,
  matterId: string,
): Promise<MatterPurgeSummary> {
  const [chunks, artifacts] = await db.$transaction([
    db.aiDocumentChunk.deleteMany({ where: { firmId: tenant.firmId, matterId } }),
    db.aiArtifact.deleteMany({ where: { firmId: tenant.firmId, run: { matterId } } }),
  ]);
  return { chunks: chunks.count, artifacts: artifacts.count };
}

/**
 * Remove a document version from the retrieval index within the caller's firm.
 * Use when a version is superseded, withdrawn or deleted so its text is no longer
 * retrievable. Firm-scoped.
 */
export async function purgeDocumentVersionIndex(
  db: PrismaClient,
  tenant: TenantContext,
  documentVersionId: string,
): Promise<{ chunks: number }> {
  const res = await db.aiDocumentChunk.deleteMany({ where: { firmId: tenant.firmId, documentVersionId } });
  return { chunks: res.count };
}

export type RetentionPosture = Readonly<{
  retainedArtifacts: number;
  retainedChunks: number;
  oldestArtifactAt: string | null;
}>;

/** Firm-scoped retention posture for the Governance Centre. */
export async function getRetentionPosture(db: PrismaClient, tenant: TenantContext): Promise<RetentionPosture> {
  const [retainedArtifacts, retainedChunks, oldest] = await Promise.all([
    db.aiArtifact.count({ where: { firmId: tenant.firmId } }),
    db.aiDocumentChunk.count({ where: { firmId: tenant.firmId } }),
    db.aiArtifact.findFirst({
      where: { firmId: tenant.firmId },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);
  return {
    retainedArtifacts,
    retainedChunks,
    oldestArtifactAt: oldest ? oldest.createdAt.toISOString() : null,
  };
}

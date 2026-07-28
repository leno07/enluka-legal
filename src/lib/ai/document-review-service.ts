import type { PrismaClient, DocumentCategory } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { runAi, type AiRunDeps } from "./run-service";
import { listVersionChunks } from "./retrieval/retrieval-service";
import { createMatterNote } from "./matter-note-service";

/**
 * Document Intelligence Review (Milestone 3I), per the pack's DOCUMENT_AI_REVIEW
 * workflow. The AI EXTRACTS atomic candidates from an authorised document version;
 * each is reviewed individually beside its source; an ACCEPTED candidate becomes a
 * proposal for an ordinary domain service (a matter note, or applying a document
 * classification). The model never mutates domain data.
 */
export interface DocumentReviewDeps {
  db: PrismaClient;
  run?: AiRunDeps;
  audit?: (e: { firmId: string; userId: string; event: string; detail: Record<string, unknown> }) => Promise<void>;
}

const VALID_CATEGORIES = new Set<string>([
  "COURT_ORDER", "WITNESS_STATEMENT", "EXPERT_REPORT", "SKELETON_ARGUMENT",
  "CORRESPONDENCE", "EVIDENCE", "PLEADING", "APPLICATION", "OTHER",
]);

type ExtractedCandidate = {
  type: string;
  label: string;
  detail?: string | null;
  documentId: string;
  documentVersionId: string;
  sourceLocator: string;
  sourceWording: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
};

export type AnalyzeResult = Readonly<{ runId: string | null; candidatesCreated: number }>;

/** Run governed extraction over one indexed document version and persist candidates. */
export async function analyzeDocumentVersion(
  deps: DocumentReviewDeps,
  input: { tenant: TenantContext; matterId: string; documentId: string; documentVersionId: string },
): Promise<Result<AnalyzeResult, AiError>> {
  const { tenant } = input;
  if (!deps.run) return failure(aiError("DEPENDENCY_UNAVAILABLE", "Analysis is not configured."));

  const context = await listVersionChunks(deps.db, tenant, input.matterId, input.documentVersionId);
  if (context.length === 0) {
    return failure(aiError("NOT_FOUND", "This document version has not been indexed."));
  }

  const run = await runAi(deps.run, {
    tenant,
    task: "DOCUMENT_SUMMARY",
    promptKey: "document_analysis_v1",
    input: { matterId: input.matterId, documentId: input.documentId, documentVersionId: input.documentVersionId },
    context,
    matterId: input.matterId,
  });
  if (!run.ok) return run;

  const output = run.value.output as { candidates: ExtractedCandidate[] };
  const candidates = output.candidates ?? [];

  for (const c of candidates) {
    await deps.db.aiDocumentCandidate.create({
      data: {
        firmId: tenant.firmId,
        matterId: input.matterId,
        documentId: c.documentId,
        documentVersionId: c.documentVersionId,
        runId: run.value.runId,
        type: c.type as ExtractedCandidate["type"] as never,
        label: c.label,
        detail: c.detail ?? null,
        sourceLocator: c.sourceLocator,
        sourceWording: c.sourceWording.slice(0, 2000),
        confidence: c.confidence,
        status: "REVIEW_REQUIRED",
      },
    });
  }

  await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.document-analysis.extracted", detail: { documentVersionId: input.documentVersionId, count: candidates.length } });
  return success({ runId: run.value.runId, candidatesCreated: candidates.length });
}

export async function listDocumentCandidates(
  db: PrismaClient,
  tenant: TenantContext,
  documentVersionId: string,
) {
  const rows = await db.aiDocumentCandidate.findMany({
    where: { firmId: tenant.firmId, documentVersionId },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    label: r.label,
    detail: r.detail,
    confidence: r.confidence,
    status: r.status,
    sourceLocator: r.sourceLocator,
    sourceWording: r.sourceWording,
    resultRef: r.resultRef,
  }));
}

export type ReviewCandidateInput = Readonly<{
  tenant: TenantContext;
  candidateId: string;
  decision: "ACCEPT" | "REJECT";
  /** Optional human edit applied before acceptance. */
  editedLabel?: string;
  editedDetail?: string;
}>;

/**
 * Review one candidate. REJECT records the decision. ACCEPT executes a SAFE
 * ordinary action by type: a document classification updates the document's
 * category; anything else is recorded as a matter note. The human is the author.
 */
export async function reviewDocumentCandidate(
  deps: DocumentReviewDeps,
  input: ReviewCandidateInput,
): Promise<Result<{ status: string; resultRef?: string }, AiError>> {
  const { tenant } = input;
  const candidate = await deps.db.aiDocumentCandidate.findFirst({
    where: { id: input.candidateId, firmId: tenant.firmId },
    select: { id: true, matterId: true, documentId: true, type: true, label: true, detail: true, sourceLocator: true, status: true },
  });
  if (!candidate) return failure(aiError("NOT_FOUND", "Candidate is not available."));
  if (candidate.status === "EXECUTED" || candidate.status === "REJECTED") {
    return failure(aiError("CONFLICT", "This candidate has already been reviewed."));
  }

  const label = input.editedLabel ?? candidate.label;
  const detail = input.editedDetail ?? candidate.detail;

  if (input.decision === "REJECT") {
    await deps.db.aiDocumentCandidate.updateMany({
      where: { id: candidate.id, firmId: tenant.firmId },
      data: { status: "REJECTED", reviewedById: tenant.userId },
    });
    await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.document-candidate.rejected", detail: { candidateId: candidate.id } });
    return success({ status: "REJECTED" });
  }

  // ACCEPT: apply a safe ordinary action.
  let resultRef: string;
  if (candidate.type === "DOCUMENT_CLASSIFICATION") {
    const category = (detail ?? "").toUpperCase();
    if (!VALID_CATEGORIES.has(category)) {
      return failure(aiError("INVALID_INPUT", "The suggested classification is not a valid category."));
    }
    // Ordinary service: update the document category (firm-scoped via the matter).
    const updated = await deps.db.document.updateMany({
      where: { id: candidate.documentId, matter: { firmId: tenant.firmId } },
      data: { category: category as DocumentCategory },
    });
    if (updated.count === 0) return failure(aiError("NOT_FOUND", "The document is not available."));
    resultRef = `document:${candidate.documentId}:${category}`;
  } else {
    // Ordinary service: record the accepted fact as a matter note.
    const note = await createMatterNote(deps.db, tenant, {
      matterId: candidate.matterId,
      body: `${candidate.type.replace(/_/g, " ")}: ${label}${detail ? ` — ${detail}` : ""} (source ${candidate.sourceLocator ?? "n/a"})`,
      source: "AI_DERIVED",
    });
    if (!note) return failure(aiError("NOT_FOUND", "The matter is not available."));
    resultRef = `note:${note.id}`;
  }

  await deps.db.aiDocumentCandidate.updateMany({
    where: { id: candidate.id, firmId: tenant.firmId },
    data: { status: "EXECUTED", reviewedById: tenant.userId, resultRef, label, detail },
  });
  await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.document-candidate.accepted", detail: { candidateId: candidate.id, resultRef } });
  return success({ status: "EXECUTED", resultRef });
}

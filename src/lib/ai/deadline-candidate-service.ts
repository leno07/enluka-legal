import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { runAi, type AiRunDeps } from "./run-service";
import { listRecentChunks } from "./retrieval/retrieval-service";
import { resolveCandidateDate, CALENDAR_RULE_VERSION } from "./deadlines/date-rules";

/**
 * Deadline Validation Studio (Milestone 3H), per the pack's Court-Order-to-Deadline
 * workflow. The AI EXTRACTS candidate obligations and their wording from an
 * authorised court order (governed run, HIGH risk, human review). DETERMINISTIC
 * rules calculate dates. A qualified human then VALIDATES each candidate, and only
 * on approval does an ordinary application service create a key date.
 *
 * INVARIANT: a court deadline is never created from model output alone. Creation
 * requires an approved candidate and a human validator; the model has no path to
 * the key_dates table.
 */
export interface DeadlineDeps {
  db: PrismaClient;
  /** Required for extraction; not used by list/validate. */
  run?: AiRunDeps;
  audit?: (e: { firmId: string; userId: string; event: string; detail: Record<string, unknown> }) => Promise<void>;
}

type ExtractedCandidate = {
  obligation: string;
  responsibleParty?: string;
  triggeringEvent?: string;
  statedDate?: string | null;
  relativeRule?: string | null;
  documentId: string;
  documentVersionId: string;
  sourceLocator: string;
  sourceWording: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
};

export type ExtractResult = Readonly<{ runId: string | null; candidatesCreated: number }>;

/** Run governed extraction over a matter's indexed court order(s) and persist candidates. */
export async function extractDeadlineCandidates(
  deps: DeadlineDeps,
  input: { tenant: TenantContext; matterId: string },
): Promise<Result<ExtractResult, AiError>> {
  const { tenant } = input;
  if (!deps.run) return failure(aiError("DEPENDENCY_UNAVAILABLE", "Extraction is not configured."));
  const context = await listRecentChunks(deps.db, tenant, input.matterId, 12);
  if (context.length === 0) {
    return failure(aiError("NOT_FOUND", "No indexed source documents are available for this matter."));
  }

  const run = await runAi(deps.run, {
    tenant,
    task: "DEADLINE_CANDIDATE",
    promptKey: "deadline_candidates_v1",
    input: { matterId: input.matterId },
    context,
    matterId: input.matterId,
  });
  if (!run.ok) return run;

  const output = run.value.output as { candidates: ExtractedCandidate[] };
  const candidates = output.candidates ?? [];

  for (const c of candidates) {
    const resolved = resolveCandidateDate({
      statedDate: c.statedDate ?? null,
      baseDate: null, // no reliable triggering-event date without human input
      relativeText: c.relativeRule ?? null,
    });
    await deps.db.aiDeadlineCandidate.create({
      data: {
        firmId: tenant.firmId,
        matterId: input.matterId,
        runId: run.value.runId,
        documentId: c.documentId,
        documentVersionId: c.documentVersionId,
        sourceLocator: c.sourceLocator,
        sourceWording: c.sourceWording.slice(0, 2000),
        obligation: c.obligation,
        responsibleParty: c.responsibleParty ?? null,
        triggeringEvent: c.triggeringEvent ?? null,
        statedDate: c.statedDate ? new Date(`${c.statedDate.slice(0, 10)}T00:00:00Z`) : null,
        relativeRule: c.relativeRule ?? null,
        calculatedDate: resolved.date ? new Date(`${resolved.date}T00:00:00Z`) : null,
        calculationBasis: resolved.basis,
        calendarRuleVersion: CALENDAR_RULE_VERSION,
        confidence: c.confidence,
        status: "REVIEW_REQUIRED",
      },
    });
  }

  await deps.audit?.({
    firmId: tenant.firmId,
    userId: tenant.userId,
    event: "ai.deadline-candidates.extracted",
    detail: { matterId: input.matterId, runId: run.value.runId, count: candidates.length },
  });

  return success({ runId: run.value.runId, candidatesCreated: candidates.length });
}

export async function listDeadlineCandidates(db: PrismaClient, tenant: TenantContext, matterId: string) {
  const rows = await db.aiDeadlineCandidate.findMany({
    where: { firmId: tenant.firmId, matterId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    obligation: r.obligation,
    responsibleParty: r.responsibleParty,
    triggeringEvent: r.triggeringEvent,
    statedDate: r.statedDate ? r.statedDate.toISOString().slice(0, 10) : null,
    relativeRule: r.relativeRule,
    calculatedDate: r.calculatedDate ? r.calculatedDate.toISOString().slice(0, 10) : null,
    calculationBasis: r.calculationBasis,
    calendarRuleVersion: r.calendarRuleVersion,
    confidence: r.confidence,
    status: r.status,
    sourceLocator: r.sourceLocator,
    sourceWording: r.sourceWording,
    createdKeyDateId: r.createdKeyDateId,
  }));
}

export type ValidateInput = Readonly<{
  tenant: TenantContext;
  candidateId: string;
  decision: "APPROVE" | "REJECT";
  /** Optional human-set/edited date (ISO) used instead of the calculated one. */
  editedDate?: string;
  reason?: string;
}>;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Human validation. APPROVE creates a key date via an ordinary service (the human
 * is the author); REJECT records a reason. A candidate can only be validated once.
 */
export async function validateDeadlineCandidate(
  deps: DeadlineDeps,
  input: ValidateInput,
): Promise<Result<{ status: string; keyDateId?: string }, AiError>> {
  const { tenant } = input;
  const candidate = await deps.db.aiDeadlineCandidate.findFirst({
    where: { id: input.candidateId, firmId: tenant.firmId },
    select: { id: true, matterId: true, obligation: true, calculatedDate: true, status: true },
  });
  if (!candidate) return failure(aiError("NOT_FOUND", "Deadline candidate is not available."));
  if (candidate.status === "EXECUTED" || candidate.status === "REJECTED") {
    return failure(aiError("CONFLICT", "This candidate has already been validated."));
  }

  if (input.decision === "REJECT") {
    await deps.db.aiDeadlineCandidate.updateMany({
      where: { id: candidate.id, firmId: tenant.firmId },
      data: { status: "REJECTED", validatedById: tenant.userId, validationReason: input.reason ?? null },
    });
    await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.deadline-candidate.rejected", detail: { candidateId: candidate.id } });
    return success({ status: "REJECTED" });
  }

  // APPROVE: a human sets the final date (edited or the deterministically calculated one).
  const finalIso = input.editedDate && ISO.test(input.editedDate)
    ? input.editedDate
    : candidate.calculatedDate
      ? candidate.calculatedDate.toISOString().slice(0, 10)
      : null;
  if (!finalIso) {
    return failure(aiError("INVALID_INPUT", "A due date is required to approve this deadline."));
  }

  // Ordinary application service: confirm the matter is in the firm, then create
  // the key date. The human validator is recorded as the owner/author.
  const matter = await deps.db.matter.findFirst({ where: { id: candidate.matterId, firmId: tenant.firmId }, select: { id: true } });
  if (!matter) return failure(aiError("NOT_FOUND", "The matter is not available."));

  const keyDate = await deps.db.keyDate.create({
    data: {
      matterId: candidate.matterId,
      title: candidate.obligation.slice(0, 200),
      description: "Created from a validated AI deadline candidate.",
      dueDate: new Date(`${finalIso}T00:00:00Z`),
      status: "ON_TRACK",
      keyDateOwnerId: tenant.userId,
      priority: "NORMAL",
    },
    select: { id: true },
  });

  await deps.db.aiDeadlineCandidate.updateMany({
    where: { id: candidate.id, firmId: tenant.firmId },
    data: { status: "EXECUTED", validatedById: tenant.userId, validationReason: input.reason ?? null, createdKeyDateId: keyDate.id },
  });

  await deps.audit?.({
    firmId: tenant.firmId,
    userId: tenant.userId,
    event: "ai.deadline-candidate.approved",
    detail: { candidateId: candidate.id, keyDateId: keyDate.id, dueDate: finalIso },
  });

  return success({ status: "EXECUTED", keyDateId: keyDate.id });
}

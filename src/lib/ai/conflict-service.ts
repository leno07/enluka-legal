import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import { runAi, type AiRunDeps } from "./run-service";
import { findConflicts, type ExistingParty } from "./conflict/conflict-search";

/**
 * Client Intake & Conflict (Milestone 3J), per the pack's CLIENT_INTAKE_AND_CONFLICT
 * workflow. The AI may EXTRACT party names from an enquiry. A DETERMINISTIC search
 * matches them against the firm's existing parties and produces POTENTIAL conflict
 * candidates. A human reviews each and clears or confirms it.
 *
 * INVARIANT: the AI never decides that a conflict is cleared. Only a human, via the
 * review service, sets a candidate's outcome.
 */
export interface ConflictDeps {
  db: PrismaClient;
  run?: AiRunDeps;
  audit?: (e: { firmId: string; userId: string; event: string; detail: Record<string, unknown> }) => Promise<void>;
}

async function loadExistingParties(db: PrismaClient, firmId: string): Promise<ExistingParty[]> {
  const [contacts, matters] = await Promise.all([
    db.contact.findMany({ where: { firmId, archivedAt: null }, select: { id: true, displayName: true }, take: 5000 }),
    db.matter.findMany({ where: { firmId }, select: { id: true, clientName: true, reference: true }, take: 5000 }),
  ]);
  return [
    ...contacts.map((c) => ({ id: c.id, kind: "CONTACT" as const, name: c.displayName })),
    ...matters.map((m) => ({ id: m.id, kind: "MATTER_CLIENT" as const, name: m.clientName, reference: m.reference })),
  ];
}

export type RunConflictInput = Readonly<{
  tenant: TenantContext;
  matterId?: string;
  names?: readonly string[];
  enquiryText?: string;
}>;

export type RunConflictResult = Readonly<{ checkId: string; names: readonly string[]; candidatesCreated: number }>;

export async function runConflictCheck(
  deps: ConflictDeps,
  input: RunConflictInput,
): Promise<Result<RunConflictResult, AiError>> {
  const { tenant } = input;

  // Names come from the caller, or from a governed AI extraction of the enquiry.
  let names = (input.names ?? []).map((n) => n.trim()).filter(Boolean);
  let runId: string | null = null;
  if (names.length === 0) {
    if (!input.enquiryText || !deps.run) {
      return failure(aiError("INVALID_INPUT", "Provide party names or enquiry text to check."));
    }
    const run = await runAi(deps.run, {
      tenant,
      task: "CONFLICT_PARTIES",
      promptKey: "conflict_parties_v1",
      input: { enquiryText: input.enquiryText },
      context: [],
    });
    if (!run.ok) return run;
    runId = run.value.runId;
    names = ((run.value.output as { names: string[] }).names ?? []).map((n) => n.trim()).filter(Boolean);
  }
  if (names.length === 0) {
    return failure(aiError("INVALID_INPUT", "No party names were available to check."));
  }

  const existing = await loadExistingParties(deps.db, tenant.firmId);
  const hits = findConflicts(names, existing);

  const check = await deps.db.aiConflictCheck.create({
    data: {
      firmId: tenant.firmId,
      matterId: input.matterId ?? null,
      requestedById: tenant.userId,
      runId,
      inputNames: names.join("; ").slice(0, 4000),
    },
    select: { id: true },
  });

  for (const h of hits) {
    await deps.db.aiConflictCandidate.create({
      data: {
        firmId: tenant.firmId,
        checkId: check.id,
        inputName: h.inputName,
        matchedName: h.party.name,
        matchedPartyKind: h.party.kind,
        matchedPartyId: h.party.id,
        matchedReference: h.party.reference ?? null,
        matchType: h.matchType,
        strength: h.strength,
        status: "REVIEW_REQUIRED",
      },
    });
  }

  await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.conflict-check.run", detail: { checkId: check.id, names: names.length, candidates: hits.length } });
  return success({ checkId: check.id, names, candidatesCreated: hits.length });
}

export async function listConflictCandidates(db: PrismaClient, tenant: TenantContext, checkId: string) {
  const rows = await db.aiConflictCandidate.findMany({
    where: { firmId: tenant.firmId, checkId },
    orderBy: { strength: "desc" },
    take: 500,
  });
  return rows.map((r) => ({
    id: r.id,
    inputName: r.inputName,
    matchedName: r.matchedName,
    matchedPartyKind: r.matchedPartyKind,
    matchedReference: r.matchedReference,
    matchType: r.matchType,
    strength: r.strength,
    status: r.status,
    reason: r.reason,
  }));
}

export type ReviewConflictInput = Readonly<{
  tenant: TenantContext;
  candidateId: string;
  decision: "CLEAR" | "CONFLICT" | "WAIVE";
  reason?: string;
}>;

const DECISION_STATUS = { CLEAR: "CLEARED", CONFLICT: "CONFLICTED", WAIVE: "WAIVED" } as const;

/** A human clears, confirms or waives a potential conflict. The AI never does this. */
export async function reviewConflictCandidate(
  deps: ConflictDeps,
  input: ReviewConflictInput,
): Promise<Result<{ status: string }, AiError>> {
  const { tenant } = input;
  const candidate = await deps.db.aiConflictCandidate.findFirst({
    where: { id: input.candidateId, firmId: tenant.firmId },
    select: { id: true, status: true },
  });
  if (!candidate) return failure(aiError("NOT_FOUND", "Conflict candidate is not available."));
  if (candidate.status !== "REVIEW_REQUIRED") {
    return failure(aiError("CONFLICT", "This candidate has already been reviewed."));
  }
  // A confirmed or waived conflict needs a recorded reason for the audit trail.
  if ((input.decision === "CONFLICT" || input.decision === "WAIVE") && !input.reason?.trim()) {
    return failure(aiError("INVALID_INPUT", "A reason is required to confirm or waive a conflict."));
  }

  const status = DECISION_STATUS[input.decision];
  await deps.db.aiConflictCandidate.updateMany({
    where: { id: candidate.id, firmId: tenant.firmId },
    data: { status, reviewedById: tenant.userId, reason: input.reason?.trim() ?? null },
  });
  await deps.audit?.({ firmId: tenant.firmId, userId: tenant.userId, event: "ai.conflict-candidate.reviewed", detail: { candidateId: candidate.id, status } });
  return success({ status });
}

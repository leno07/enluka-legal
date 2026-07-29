import {
  clientFacingStatus,
  CLIENT_STATUS_MESSAGE,
  type ClientOnboardingStatus,
  type OnboardingProgressSignals,
} from "../policies";

/**
 * Onboarding projections (Milestone 3N, s.9, s.12).
 *
 * The client-facing projection is built by ALLOW-LISTING safe fields, so the
 * confidential compliance signals an onboarding case carries — sanctions
 * candidates, PEP results, conflict results, internal risk scores, reviewer notes,
 * escalation reasons — can never reach the client. A new confidential field added
 * upstream simply will not appear in the projection.
 */

/** A task the client can see and act on. Never a compliance result. */
export interface ClientOnboardingTask {
  id: string;
  label: string;
  completed: boolean;
}

/** The complete safe onboarding view for a client. */
export interface ClientOnboardingProjection {
  caseId: string;
  status: ClientOnboardingStatus;
  statusMessage: string;
  clientTasks: readonly ClientOnboardingTask[];
}

/**
 * The internal onboarding record this projection accepts. Deliberately a superset
 * carrying confidential fields so tests can prove they never reach the client.
 */
export interface InternalOnboardingCase {
  id: string;
  signals: OnboardingProgressSignals;
  // Confidential — MUST NOT be projected.
  sanctionsCandidates?: readonly unknown[];
  pepResult?: unknown;
  conflictResult?: unknown;
  internalRiskScore?: number;
  reviewerNotes?: readonly string[];
  escalationReason?: string;
  // Client-safe tasks.
  tasks?: readonly { id: string; label: string; completed: boolean; portalVisible: boolean }[];
}

export function projectOnboardingForClient(record: InternalOnboardingCase): ClientOnboardingProjection {
  const status = clientFacingStatus(record.signals);
  const clientTasks: ClientOnboardingTask[] = (record.tasks ?? [])
    .filter((t) => t.portalVisible)
    .map((t) => ({ id: t.id, label: t.label, completed: t.completed }));

  return {
    caseId: record.id,
    status,
    statusMessage: CLIENT_STATUS_MESSAGE[status],
    clientTasks,
  };
}

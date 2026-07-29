/**
 * Client portal projection (Milestone 3M, s.12 and s.13).
 *
 * The portal and the client AI assistant must both read from ONE restricted
 * projection of a matter, never from the internal record. This module defines the
 * safe client shape and a pure function that builds it from an internal record,
 * dropping everything the client must not see: internal notes, internal
 * chronology, staff comments, risk flags, conflict information, internal billing
 * narratives, privileged/unapproved documents, AI incidents and model reasoning.
 *
 * Because the projection is the ONLY thing that leaves the boundary, and it is
 * built by allow-listing fields (not by trying to strip a rich object), a new
 * internal field added upstream cannot silently leak: it simply will not appear.
 */

/** A document as it may appear to a client — only if approved for the portal. */
export type ClientVisibleDocument = Readonly<{
  id: string;
  displayName: string;
  category: string | null;
  sharedAt: string;
  awaitingSignature: boolean;
}>;

/** A client update as approved for the portal. */
export type ClientVisibleUpdate = Readonly<{
  id: string;
  summary: string;
  approvedAt: string;
}>;

export type ClientVisibleAction = Readonly<{
  id: string;
  label: string;
  dueDate: string | null;
  completed: boolean;
}>;

export type ClientVisibleAppointment = Readonly<{
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
}>;

/** The complete safe projection of a matter for a client. No internal fields. */
export type ClientMatterProjection = Readonly<{
  matterId: string;
  reference: string;
  title: string;
  /** The APPROVED, client-facing stage label only (never an internal status). */
  currentStage: string;
  mostRecentUpdate: ClientVisibleUpdate | null;
  whatHappensNext: string | null;
  actionsRequired: readonly ClientVisibleAction[];
  upcomingAppointments: readonly ClientVisibleAppointment[];
  documents: readonly ClientVisibleDocument[];
  /** ISO time of the newest approved source, for the assistant's disclosure. */
  lastApprovedAt: string | null;
}>;

/**
 * The internal shape this projection accepts. Deliberately a superset: it carries
 * internal-only fields so the tests can prove they never reach the projection.
 */
export type InternalMatterForClient = Readonly<{
  id: string;
  reference: string;
  title: string;
  clientFacingStage: string;
  internalStatus?: string; // MUST NOT be projected
  internalRiskFlags?: readonly string[]; // MUST NOT be projected
  internalNotes?: readonly { body: string }[]; // MUST NOT be projected
  internalChronology?: readonly unknown[]; // MUST NOT be projected
  conflictInformation?: unknown; // MUST NOT be projected
  internalBillingNarrative?: string; // MUST NOT be projected
  aiIncidents?: readonly unknown[]; // MUST NOT be projected
  nextStepForClient?: string | null;
  updates?: readonly {
    id: string;
    summary: string;
    approvedAt: Date | string | null;
    portalApproved: boolean;
  }[];
  actions?: readonly {
    id: string;
    label: string;
    dueDate?: Date | string | null;
    completed: boolean;
    portalVisible: boolean;
  }[];
  appointments?: readonly {
    id: string;
    title: string;
    startsAt: Date | string;
    location?: string | null;
    portalVisible: boolean;
  }[];
  documents?: readonly {
    id: string;
    displayName: string;
    category?: string | null;
    sharedAt?: Date | string | null;
    portalVisible: boolean;
    privileged: boolean;
    awaitingSignature?: boolean;
  }[];
}>;

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/**
 * Build the safe client projection by ALLOW-LISTING approved fields. Any update,
 * action, appointment or document not explicitly approved/visible for the portal
 * is omitted; privileged documents are always omitted regardless of any flag.
 */
export function projectMatterForClient(record: InternalMatterForClient): ClientMatterProjection {
  const approvedUpdates = (record.updates ?? [])
    .filter((u) => u.portalApproved)
    .map((u) => ({ id: u.id, summary: u.summary, approvedAt: iso(u.approvedAt) ?? "" }))
    .filter((u) => u.approvedAt.length > 0)
    .sort((a, b) => b.approvedAt.localeCompare(a.approvedAt));

  const documents: ClientVisibleDocument[] = (record.documents ?? [])
    .filter((d) => d.portalVisible && !d.privileged)
    .map((d) => ({
      id: d.id,
      displayName: d.displayName,
      category: d.category ?? null,
      sharedAt: iso(d.sharedAt) ?? "",
      awaitingSignature: d.awaitingSignature === true,
    }));

  const actionsRequired: ClientVisibleAction[] = (record.actions ?? [])
    .filter((a) => a.portalVisible)
    .map((a) => ({ id: a.id, label: a.label, dueDate: iso(a.dueDate), completed: a.completed }));

  const upcomingAppointments: ClientVisibleAppointment[] = (record.appointments ?? [])
    .filter((a) => a.portalVisible)
    .map((a) => ({ id: a.id, title: a.title, startsAt: iso(a.startsAt) ?? "", location: a.location ?? null }));

  const mostRecentUpdate = approvedUpdates[0] ?? null;

  const lastApprovedAt = [
    mostRecentUpdate?.approvedAt ?? null,
    ...documents.map((d) => d.sharedAt),
  ]
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .sort((a, b) => b.localeCompare(a))[0] ?? null;

  return {
    matterId: record.id,
    reference: record.reference,
    title: record.title,
    currentStage: record.clientFacingStage,
    mostRecentUpdate,
    whatHappensNext: record.nextStepForClient ?? null,
    actionsRequired,
    upcomingAppointments,
    documents,
    lastApprovedAt,
  };
}

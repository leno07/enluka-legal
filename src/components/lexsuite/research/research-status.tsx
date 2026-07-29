import { StatusBadge, type StatusTone } from "@/components/lexsuite/status-badge";

/**
 * Legal-research status badges (Milestone 3Q-R2A). Status is always conveyed as
 * TEXT (via StatusBadge, which adds a shape marker, never colour alone). The
 * SOURCE badge is deliberate: fixture/link-out/commercial content is NEVER labelled
 * "Live", so demonstration data can never be mistaken for live legal information.
 */

const CITATION_TREATMENT: Record<string, { label: string; tone: StatusTone }> = {
  VERIFIED_BY_LICENSED_PROVIDER: { label: "Verified (licensed provider)", tone: "success" },
  PRIMARY_SOURCE_LOCATED: { label: "Primary source located", tone: "info" },
  REQUIRES_MANUAL_CHECK: { label: "Requires manual check", tone: "warning" },
  TREATMENT_UNAVAILABLE: { label: "Treatment unavailable", tone: "warning" },
  SUPERSEDED_OR_NEGATIVE_TREATMENT: { label: "Superseded / negative", tone: "danger" },
  NOT_ASSESSED: { label: "Not assessed", tone: "neutral" },
  INVALID_OR_UNRESOLVED: { label: "Invalid / unresolved", tone: "danger" },
};

export function CitationTreatmentBadge({ state }: { state: string }) {
  const c = CITATION_TREATMENT[state] ?? { label: state, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

const FULL_TEXT: Record<string, { label: string; tone: StatusTone }> = {
  METADATA_ONLY: { label: "Metadata only", tone: "neutral" },
  DEEP_LINK_ONLY: { label: "Deep link only", tone: "info" },
  EXCERPT_PERMITTED: { label: "Excerpt permitted", tone: "info" },
  FULL_TEXT_LICENSED: { label: "Full text (licensed)", tone: "success" },
  UNAVAILABLE: { label: "Unavailable", tone: "warning" },
};

export function FullTextBadge({ state }: { state: string }) {
  const c = FULL_TEXT[state] ?? { label: state, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

const PROVIDER_ACCESS: Record<string, { label: string; tone: StatusTone }> = {
  AVAILABLE: { label: "Available", tone: "success" },
  LIMITED: { label: "Limited", tone: "info" },
  ENTITLEMENT_REQUIRED: { label: "Entitlement required", tone: "warning" },
  CONFIGURATION_REQUIRED: { label: "Configuration required", tone: "warning" },
  UNAVAILABLE: { label: "Unavailable", tone: "danger" },
  DISABLED: { label: "Disabled", tone: "neutral" },
};

export function ProviderStatusBadge({ status }: { status: string }) {
  const c = PROVIDER_ACCESS[status] ?? { label: status, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

const SOURCE_LABEL: Record<string, { label: string; tone: StatusTone }> = {
  // Fixture and demonstration data are never labelled "Live".
  FIXTURE: { label: "Fixture data", tone: "warning" },
  LINK_OUT: { label: "Link-out", tone: "info" },
  COMMERCIAL: { label: "Commercial (blocked)", tone: "neutral" },
  LIVE: { label: "Live", tone: "success" },
};

export function SourceLabelBadge({ label }: { label: string }) {
  const c = SOURCE_LABEL[label] ?? { label, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

const REQUEST_STATE: Record<string, { label: string; tone: StatusTone }> = {
  REQUESTED: { label: "Requested", tone: "neutral" },
  ASSIGNED: { label: "Assigned", tone: "info" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  SOURCES_IDENTIFIED: { label: "Sources identified", tone: "info" },
  DRAFT_READY: { label: "Draft ready", tone: "info" },
  REVIEW_REQUIRED: { label: "Review required", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export function RequestStateBadge({ state }: { state: string }) {
  const c = REQUEST_STATE[state] ?? { label: state, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

const MEMO_REVIEW: Record<string, { label: string; tone: StatusTone }> = {
  REVIEW_REQUIRED: { label: "Awaiting review", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  NOT_REQUIRED: { label: "No review required", tone: "neutral" },
};

export function MemoReviewBadge({ state }: { state: string }) {
  const c = MEMO_REVIEW[state] ?? { label: state, tone: "neutral" as StatusTone };
  return <StatusBadge tone={c.tone}>{c.label}</StatusBadge>;
}

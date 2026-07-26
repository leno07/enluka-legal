/**
 * Outbox event catalogue (Milestone 1C).
 *
 * Small, deliberately incomplete: only the events implemented in this milestone.
 * Event names are stable identifiers written to `outbox_events.event_type` and
 * must not be renamed once emitted in any environment.
 */
export const OUTBOX_EVENTS = {
  BUNDLE_GENERATION_REQUESTED: "bundle.generation.requested",
  BUNDLE_GENERATED: "bundle.generated",
  BUNDLE_GENERATION_FAILED: "bundle.generation.failed",
} as const;

export type OutboxEventType = (typeof OUTBOX_EVENTS)[keyof typeof OUTBOX_EVENTS];

/**
 * Only these event types are published to a BullMQ queue by the dispatcher.
 * Terminal record-only events (`bundle.generated`, `bundle.generation.failed`)
 * are intentionally absent — they are an audit/extension trail, not queue jobs.
 */
export const EVENT_QUEUE_MAP = {
  "bundle.generation.requested": "bundle-generation",
} as const satisfies Partial<Record<OutboxEventType, string>>;

export type PublishableEventType = keyof typeof EVENT_QUEUE_MAP;

/** Event types that genuinely have no firm (none yet). Everything else is tenant-owned. */
export const GLOBAL_EVENT_TYPES: ReadonlySet<OutboxEventType> = new Set();

export function isKnownEventType(t: string): t is OutboxEventType {
  return (Object.values(OUTBOX_EVENTS) as string[]).includes(t);
}

export function publishableEventTypes(): PublishableEventType[] {
  return Object.keys(EVENT_QUEUE_MAP) as PublishableEventType[];
}

export function queueForEvent(t: string): string | null {
  return (EVENT_QUEUE_MAP as Record<string, string>)[t] ?? null;
}

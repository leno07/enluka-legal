import type { StatusTone } from "./status-badge";

/**
 * DEMONSTRATION FIXTURES ONLY (Milestone 2A).
 *
 * These are fictitious, non-production sample rows used to shape the new
 * dashboard where the current application does not yet expose the underlying
 * data (work queue, exceptions, activity). They contain NO real client data and
 * MUST NOT be presented as live figures. Numeric "at a glance" metrics come from
 * the real `/api/dashboard` query, passed in separately as props.
 */
export interface PriorityItem {
  id: string;
  matterRef: string;
  title: string;
  label: string;
  tone: StatusTone;
}

export const DEMO_PRIORITY: PriorityItem[] = [
  {
    id: "p1",
    matterRef: "MAT-2026-0142",
    title: "Aldgate Holdings — disclosure review",
    label: "Awaiting approval",
    tone: "warning",
  },
  {
    id: "p2",
    matterRef: "MAT-2026-0118",
    title: "Renforth Construction — directions order",
    label: "Deadline unconfirmed",
    tone: "info",
  },
  {
    id: "p3",
    matterRef: "MAT-2026-0090",
    title: "Bourne Estate — completion enquiries",
    label: "Client response overdue",
    tone: "warning",
  },
];

export const DEMO_EXCEPTIONS: PriorityItem[] = [
  {
    id: "e1",
    matterRef: "MAT-2026-0142",
    title: "Trial bundle — Aldgate Holdings",
    label: "Bundle generation failed",
    tone: "danger",
  },
  {
    id: "e2",
    matterRef: "MAT-2026-0203",
    title: "New enquiry — Vale & Co",
    label: "Conflict review required",
    tone: "danger",
  },
];

export interface ActivityItem {
  id: string;
  when: string;
  text: string;
}

export const DEMO_ACTIVITY: ActivityItem[] = [
  { id: "a1", when: "10:24", text: "Directions confirmed on MAT-2026-0118" },
  { id: "a2", when: "09:51", text: "Witness statement uploaded to MAT-2026-0142" },
  { id: "a3", when: "Yesterday", text: "Key date added to MAT-2026-0090" },
];

/**
 * Work Queue view-model types (Milestone 2B). Normalises supported work items
 * across existing models WITHOUT changing any database model.
 */
export type WorkPriority = "low" | "normal" | "high" | "critical";

export type WorkSourceType =
  | "direction"
  | "key-date"
  | "bundle"
  | "notification";

export type WorkView =
  | "my-work"
  | "due-soon"
  | "overdue"
  | "approvals"
  | "exceptions"
  | "completed";

export const WORK_VIEWS: WorkView[] = [
  "my-work",
  "due-soon",
  "overdue",
  "approvals",
  "exceptions",
  "completed",
];

export const WORK_PRIORITIES: WorkPriority[] = [
  "low",
  "normal",
  "high",
  "critical",
];

export interface WorkQueueItem {
  id: string;
  sourceType: WorkSourceType;
  title: string;
  summary?: string;
  /** Explicit legal status phrase, e.g. "Overdue by 2 days". */
  status: string;
  priority: WorkPriority;
  dueAt?: string;
  dueLabel?: string;
  matterId?: string;
  matterReference?: string;
  clientDisplayName?: string;
  assigneeDisplayName?: string;
  requiresAction: boolean;
  actionHref: string;
  /** Views this item belongs to (used for filtering/counts). */
  views: WorkView[];
}

export interface WorkQueueFilters {
  view: WorkView;
  priority?: WorkPriority;
  search?: string;
  limit: number;
}

export interface WorkQueueViewModel {
  view: WorkView;
  items: WorkQueueItem[];
  counts: Record<WorkView, number>;
  total: number;
  truncated: boolean;
  /** Sources that failed to load (partial data), never with error detail. */
  degradedSources: WorkSourceType[];
}

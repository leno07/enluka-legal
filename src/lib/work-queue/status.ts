import type { WorkPriority } from "./types";

/**
 * Pure status/priority/date helpers (Milestone 2B). All accept an explicit
 * `now` so they are deterministic and unit-testable.
 */
const DAY_MS = 86_400_000;

function startOfDay(d: Date): Date {
  // UTC day boundary keeps day-granularity labels deterministic regardless of
  // server/test timezone. Adequate for the day-level status phrasing here.
  const c = new Date(d);
  c.setUTCHours(0, 0, 0, 0);
  return c;
}

/** Whole-day difference (to - from), by calendar day. */
export function dayDelta(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}

export function isOverdue(due: Date | null | undefined, now: Date): boolean {
  if (!due) return false;
  return dayDelta(now, due) < 0;
}

export function isDueSoon(
  due: Date | null | undefined,
  now: Date,
  withinDays = 7,
): boolean {
  if (!due) return false;
  const d = dayDelta(now, due);
  return d >= 0 && d <= withinDays;
}

/** Human, explicit due-date phrase (never colour-only). */
export function dueLabel(
  due: Date | null | undefined,
  now: Date,
): string | undefined {
  if (!due) return undefined;
  const d = dayDelta(now, due);
  if (d < 0) {
    const n = Math.abs(d);
    return n === 1 ? "Overdue by 1 day" : `Overdue by ${n} days`;
  }
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `Due in ${d} days`;
}

export function derivePriority(opts: {
  overdue?: boolean;
  dueSoon?: boolean;
  breach?: boolean;
  failed?: boolean;
}): WorkPriority {
  if (opts.breach || opts.failed) return "critical";
  if (opts.overdue) return "critical";
  if (opts.dueSoon) return "high";
  return "normal";
}

const PRIORITY_RANK: Record<WorkPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
};

/**
 * Stable sort: critical/overdue first, then by priority, then soonest due date,
 * then title. Items without a due date sort after those with one.
 */
export function compareWorkItems(
  a: { priority: WorkPriority; dueAt?: string; title: string },
  b: { priority: WorkPriority; dueAt?: string; title: string },
): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  const aDue = a.dueAt ? Date.parse(a.dueAt) : Number.POSITIVE_INFINITY;
  const bDue = b.dueAt ? Date.parse(b.dueAt) : Number.POSITIVE_INFINITY;
  if (aDue !== bDue) return aDue - bDue;
  return a.title.localeCompare(b.title);
}

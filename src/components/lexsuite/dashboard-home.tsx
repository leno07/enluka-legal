import Link from "next/link";
import type { Role } from "@prisma/client";
import { ArrowRight, CalendarClock, ClipboardList, Landmark, Settings2 } from "lucide-react";
import { PageHeading } from "./page-heading";
import { SectionHeading } from "./section-heading";
import { StatusBadge } from "./status-badge";
import { EmptyState } from "./empty-state";
import { canSeeFinance, canSeeControlCentre } from "@/lib/ui-visibility";
import {
  DEMO_PRIORITY,
  DEMO_EXCEPTIONS,
  DEMO_ACTIVITY,
  type PriorityItem,
} from "./dashboard-fixtures";

/**
 * Role-based dashboard foundation (Milestone 2A, Part F).
 *
 * Editorial layout — priority first, secondary "at a glance" metrics after, then
 * exceptions, activity and a role-specific panel. Finance and admin content are
 * hidden without the corresponding role (UI aid; the server still authorises).
 * Numeric metrics come from the real dashboard query; the qualitative lists are
 * clearly-labelled demonstration fixtures.
 */
export interface DashboardMetrics {
  activeMatters: number;
  upcomingDeadlines: number;
  overdue: number;
  unreadNotifications: number;
}

function PriorityRow({ item }: { item: PriorityItem }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line bg-surface px-4 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-ink">{item.title}</div>
        <div className="text-xs text-muted-ink">{item.matterRef}</div>
      </div>
      <StatusBadge tone={item.tone}>{item.label}</StatusBadge>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface px-4 py-3">
      <div className="text-2xl font-semibold tabular-nums text-ink">{value}</div>
      <div className="mt-0.5 text-xs text-muted-ink">{label}</div>
    </div>
  );
}

export function DashboardHome({
  firstName,
  role,
  metrics,
}: {
  firstName: string;
  role: Role;
  metrics?: DashboardMetrics;
}) {
  const showFinance = canSeeFinance(role);
  const showAdmin = canSeeControlCentre(role);

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Today"
        title={`Good day, ${firstName}`}
        description="Your priorities, deadlines and exceptions across active matters."
      />

      {/* 1 — Today's priority (before secondary metrics) */}
      <section aria-labelledby="priority-heading">
        <SectionHeading title="Today's priorities" />
        <h2 id="priority-heading" className="sr-only">
          Today&apos;s priorities
        </h2>
        {DEMO_PRIORITY.length > 0 ? (
          <ul className="space-y-2">
            {DEMO_PRIORITY.map((item) => (
              <PriorityRow key={item.id} item={item} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="Nothing needs you right now"
            description="New priorities will appear here as matters progress."
          />
        )}
      </section>

      {/* 2 — Secondary "at a glance" metrics */}
      <section aria-label="At a glance">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Active matters" value={metrics?.activeMatters ?? "—"} />
          <Metric label="Upcoming deadlines" value={metrics?.upcomingDeadlines ?? "—"} />
          <Metric label="Overdue items" value={metrics?.overdue ?? "—"} />
          <Metric label="Unread notifications" value={metrics?.unreadNotifications ?? "—"} />
        </div>
      </section>

      {/* 3 — Deadlines & exceptions */}
      <section aria-labelledby="exceptions-heading">
        <SectionHeading title="Requiring review" description="Exceptions to clear before they escalate." />
        <h2 id="exceptions-heading" className="sr-only">
          Requiring review
        </h2>
        <ul className="space-y-2">
          {DEMO_EXCEPTIONS.map((item) => (
            <PriorityRow key={item.id} item={item} />
          ))}
        </ul>
      </section>

      {/* 4 — Recent activity + 5 — role-specific panel */}
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="activity-heading">
          <SectionHeading title="Recent matter activity" />
          <h2 id="activity-heading" className="sr-only">
            Recent matter activity
          </h2>
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
            {DEMO_ACTIVITY.map((a) => (
              <li key={a.id} className="flex items-baseline gap-3 px-4 py-3 text-sm">
                <span className="w-16 shrink-0 text-xs text-muted-ink">{a.when}</span>
                <span className="text-ink">{a.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-4" aria-label="Role shortcuts">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-ink">
              <CalendarClock className="size-4 text-brand" aria-hidden />
              Deadlines
            </div>
            <Link href="/key-dates" className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
              Review key dates <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          {showFinance ? (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-ink">
                <Landmark className="size-4 text-brass" aria-hidden />
                Time &amp; Money
              </div>
              <p className="text-sm text-muted-ink">
                WIP and billing summaries appear here for authorised roles.
              </p>
            </div>
          ) : null}

          {showAdmin ? (
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-ink">
                <Settings2 className="size-4 text-ink-800" aria-hidden />
                Control Centre
              </div>
              <Link href="/admin/audit-log" className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
                Open audit log <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          ) : null}
        </aside>
      </div>

      <p className="text-xs text-muted-ink">
        Priority, exception and activity rows above are demonstration data for the new
        dashboard preview. Numeric totals reflect your firm&apos;s live records.
      </p>
    </div>
  );
}

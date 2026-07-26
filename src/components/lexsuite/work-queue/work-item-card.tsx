import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StatusBadge, type StatusTone } from "../status-badge";
import type { WorkQueueItem, WorkPriority } from "@/lib/work-queue/types";

const priorityTone: Record<WorkPriority, StatusTone> = {
  critical: "danger",
  high: "warning",
  normal: "info",
  low: "neutral",
};

const priorityLabel: Record<WorkPriority, string> = {
  critical: "Critical",
  high: "High",
  normal: "Normal",
  low: "Low",
};

/**
 * A single Work Queue item (Milestone 2B). Responsive: stacks on mobile, becomes
 * a row on wider screens. Status and priority are text + badge, never colour
 * alone. Long references/titles wrap safely.
 */
export function WorkItemCard({ item }: { item: WorkQueueItem }) {
  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={priorityTone[item.priority]}>
              {priorityLabel[item.priority]}
            </StatusBadge>
            <span className="text-sm font-medium text-ink break-words">
              {item.title}
            </span>
          </div>
          {item.summary ? (
            <p className="mt-1 line-clamp-2 text-sm text-muted-ink">{item.summary}</p>
          ) : null}
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-ink">
            {item.matterReference ? (
              <div>
                <dt className="sr-only">Matter</dt>
                <dd className="break-all">{item.matterReference}</dd>
              </div>
            ) : null}
            {item.clientDisplayName ? (
              <div>
                <dt className="sr-only">Client</dt>
                <dd className="break-words">{item.clientDisplayName}</dd>
              </div>
            ) : null}
            {item.assigneeDisplayName ? (
              <div>
                <dt className="sr-only">Assignee</dt>
                <dd>{item.assigneeDisplayName}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <span className="text-sm font-medium text-ink">{item.status}</span>
          <Link
            href={item.actionHref}
            className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            aria-label={`Open ${item.title}`}
          >
            {item.requiresAction ? "Take action" : "View"}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </li>
  );
}

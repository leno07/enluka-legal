"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, X, ClipboardList } from "lucide-react";
import { PageHeading } from "../page-heading";
import { EmptyState } from "../empty-state";
import { InlineAlert } from "../inline-alert";
import { Spinner } from "../loading";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WorkItemCard } from "./work-item-card";
import {
  WORK_VIEWS,
  WORK_PRIORITIES,
  type WorkQueueFilters,
  type WorkQueueViewModel,
  type WorkView,
} from "@/lib/work-queue/types";

const VIEW_LABELS: Record<WorkView, string> = {
  "my-work": "My Work",
  "due-soon": "Due Soon",
  overdue: "Overdue",
  approvals: "Approvals",
  exceptions: "Exceptions",
  completed: "Completed",
};

const EMPTY_COPY: Record<WorkView, string> = {
  "my-work": "You have no assigned work right now.",
  "due-soon": "Nothing is due in the next few days.",
  overdue: "Nothing is overdue. Good work.",
  approvals: "No items are awaiting approval.",
  exceptions: "No exceptions need attention.",
  completed: "No recently completed work to show.",
};

export interface WorkQueueViewProps {
  model?: WorkQueueViewModel;
  filters: WorkQueueFilters;
  isLoading?: boolean;
  isError?: boolean;
  /** Build a URL for a partial filter change (view/priority), preserving the rest. */
  hrefFor: (patch: Partial<Pick<WorkQueueFilters, "view" | "priority">>) => string;
  resetHref: string;
  onSearch?: (value: string) => void;
}

export function WorkQueueView({
  model,
  filters,
  isLoading,
  isError,
  hrefFor,
  resetHref,
  onSearch,
}: WorkQueueViewProps) {
  const [search, setSearch] = useState(filters.search ?? "");
  const hasFilters = Boolean(filters.priority || filters.search);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Work Queue"
        title="What needs you"
        description="Priorities, approvals, deadlines and exceptions across your firm's matters."
      />

      {/* View tabs with counts */}
      <nav aria-label="Work views" className="flex flex-wrap gap-1 border-b border-line">
        {WORK_VIEWS.map((v) => {
          const active = filters.view === v;
          return (
            <Link
              key={v}
              href={hrefFor({ view: v })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px rounded-t-[var(--radius-control)] border-b-2 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                active
                  ? "border-brand font-medium text-ink"
                  : "border-transparent text-muted-ink hover:text-ink",
              )}
            >
              {VIEW_LABELS[v]}
              {model ? (
                <span className="ml-1.5 text-xs text-muted-ink">{model.counts[v]}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch?.(search);
          }}
          className="flex w-full max-w-xs items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-ink" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or matter"
              aria-label="Search work items"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-ink">Priority:</span>
          <Link
            href={hrefFor({ priority: undefined })}
            aria-current={!filters.priority ? "true" : undefined}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
              !filters.priority ? "border-brand text-brand-700" : "border-line text-muted-ink",
            )}
          >
            All
          </Link>
          {WORK_PRIORITIES.filter((p) => p !== "low").map((p) => (
            <Link
              key={p}
              href={hrefFor({ priority: p })}
              aria-current={filters.priority === p ? "true" : undefined}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs capitalize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                filters.priority === p ? "border-brand text-brand-700" : "border-line text-muted-ink",
              )}
            >
              {p}
            </Link>
          ))}
        </div>
      </div>

      {/* Active filter summary + reset */}
      {hasFilters ? (
        <div className="flex items-center gap-2 text-sm text-muted-ink">
          <span>
            Filtered
            {filters.priority ? ` by ${filters.priority} priority` : ""}
            {filters.search ? ` matching "${filters.search}"` : ""}.
          </span>
          <Link
            href={resetHref}
            className="inline-flex items-center gap-1 text-brand-700 hover:underline"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </Link>
        </div>
      ) : null}

      {model?.degradedSources.length ? (
        <InlineAlert variant="warning" title="Partial results">
          Some work could not be loaded and may be missing. Try again shortly.
        </InlineAlert>
      ) : null}

      {/* Body states */}
      {isLoading ? (
        <div className="py-10">
          <Spinner label="Loading work queue" />
        </div>
      ) : isError ? (
        <InlineAlert variant="danger" title="Unable to load the work queue">
          Please try again. If this persists, contact support.
        </InlineAlert>
      ) : model && model.items.length > 0 ? (
        <>
          <ul className="space-y-3">
            {model.items.map((item) => (
              <WorkItemCard key={item.id} item={item} />
            ))}
          </ul>
          {model.truncated ? (
            <p className="text-sm text-muted-ink">
              Showing the first {model.items.length} of {model.total}. Refine filters to narrow the list.
            </p>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title={EMPTY_COPY[filters.view]}
          description={hasFilters ? "No results for the current filters." : undefined}
          action={
            hasFilters ? (
              <Button asChild variant="outline" size="sm">
                <Link href={resetHref}>Clear filters</Link>
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

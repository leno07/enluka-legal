"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, X, Users, Plus } from "lucide-react";
import { PageHeading } from "../page-heading";
import { EmptyState } from "../empty-state";
import { InlineAlert } from "../inline-alert";
import { Spinner } from "../loading";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ClientCard } from "./client-card";
import type {
  ClientListFilters,
  ClientListViewModel,
} from "@/lib/client-360/types";

export interface ClientsListViewProps {
  model?: ClientListViewModel;
  filters: ClientListFilters;
  isLoading?: boolean;
  isError?: boolean;
  canCreate?: boolean;
  hrefFor: (patch: Partial<Pick<ClientListFilters, "type" | "status">>) => string;
  resetHref: string;
  onSearch?: (value: string) => void;
}

const TYPE_TABS: Array<{ key: "all" | "person" | "organisation"; label: string }> = [
  { key: "all", label: "All" },
  { key: "person", label: "People" },
  { key: "organisation", label: "Organisations" },
];

const STATUS_TABS: Array<{ key: ClientListFilters["status"]; label: string }> = [
  { key: "active", label: "Active" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
];

export function ClientsListView({
  model,
  filters,
  isLoading,
  isError,
  canCreate,
  hrefFor,
  resetHref,
  onSearch,
}: ClientsListViewProps) {
  const [search, setSearch] = useState(filters.search ?? "");
  const hasFilters = Boolean(filters.search || filters.type || filters.status !== "active");

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Clients"
        title="Clients"
        description="People and organisations your firm acts for."
        actions={
          canCreate ? (
            <Button asChild size="sm">
              <Link href="/clients/new">
                <Plus className="size-4" aria-hidden /> New client
              </Link>
            </Button>
          ) : undefined
        }
      />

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
              placeholder="Search name or email"
              aria-label="Search clients"
              className="pl-8"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Client type">
            {TYPE_TABS.map((t) => {
              const active = (filters.type ?? "all") === t.key;
              const patch = t.key === "all" ? { type: undefined } : { type: t.key as "person" | "organisation" };
              return (
                <Link key={t.key} href={hrefFor(patch)} aria-current={active ? "true" : undefined}
                  className={cn("rounded-full border px-2.5 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", active ? "border-brand text-brand-700" : "border-line text-muted-ink")}>
                  {t.label}
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Client status">
            {STATUS_TABS.map((t) => {
              const active = filters.status === t.key;
              return (
                <Link key={t.key} href={hrefFor({ status: t.key })} aria-current={active ? "true" : undefined}
                  className={cn("rounded-full border px-2.5 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", active ? "border-brand text-brand-700" : "border-line text-muted-ink")}>
                  {t.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {hasFilters ? (
        <div className="flex items-center gap-2 text-sm text-muted-ink">
          <span>Filtered.</span>
          <Link href={resetHref} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
            <X className="size-3.5" aria-hidden /> Clear filters
          </Link>
        </div>
      ) : null}

      {isLoading ? (
        <div className="py-10"><Spinner label="Loading clients" /></div>
      ) : isError ? (
        <InlineAlert variant="danger" title="Unable to load clients">
          Please try again shortly.
        </InlineAlert>
      ) : model && model.items.length > 0 ? (
        <>
          <ul className="space-y-3">
            {model.items.map((c) => <ClientCard key={c.id} client={c} />)}
          </ul>
          {model.truncated ? (
            <p className="text-sm text-muted-ink">
              Showing the first {model.items.length} of {model.total}. Refine filters to narrow the list.
            </p>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={Users}
          title={hasFilters ? "No clients match your filters" : "No clients yet"}
          description={hasFilters ? "Try clearing the filters." : "Create a client or link one from a matter."}
          action={
            hasFilters ? (
              <Button asChild variant="outline" size="sm"><Link href={resetHref}>Clear filters</Link></Button>
            ) : canCreate ? (
              <Button asChild size="sm"><Link href="/clients/new">New client</Link></Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

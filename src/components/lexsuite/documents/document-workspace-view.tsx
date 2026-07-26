"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, X, FileText, AlertTriangle } from "lucide-react";
import { PageHeading } from "../page-heading";
import { SectionHeading } from "../section-heading";
import { EmptyState } from "../empty-state";
import { InlineAlert } from "../inline-alert";
import { StatusBadge, type StatusTone } from "../status-badge";
import { Spinner } from "../loading";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DocumentCard } from "./document-card";
import type {
  DocumentWorkspaceViewModel,
  DocumentWorkspaceItem,
} from "@/lib/document-workspace/types";

const TYPE_TABS: Array<{ key?: string; label: string }> = [
  { key: undefined, label: "All types" },
  { key: "COURT_ORDER", label: "Court orders" },
  { key: "WITNESS_STATEMENT", label: "Witness statements" },
  { key: "CORRESPONDENCE", label: "Correspondence" },
  { key: "EVIDENCE", label: "Evidence" },
];

const bundleTone: Record<string, StatusTone> = {
  READY: "success",
  GENERATING: "info",
  FAILED: "danger",
  DRAFT: "neutral",
};

export interface DocumentWorkspaceViewProps {
  model?: DocumentWorkspaceViewModel;
  isLoading?: boolean;
  isError?: boolean;
  canUpload?: boolean;
  hrefFor: (patch: { type?: string | null; page?: number }) => string;
  resetHref: string;
  onSearch?: (value: string) => void;
  onPreview?: (item: DocumentWorkspaceItem) => void;
  onDownload?: (item: DocumentWorkspaceItem) => void;
  uploadSlot?: React.ReactNode;
}

export function DocumentWorkspaceView({
  model,
  isLoading,
  isError,
  hrefFor,
  resetHref,
  onSearch,
  onPreview,
  onDownload,
  uploadSlot,
}: DocumentWorkspaceViewProps) {
  const [search, setSearch] = useState(model?.filters.query ?? "");
  const filters = model?.filters ?? {};
  const hasFilters = Boolean(filters.query || filters.matterId || filters.documentType);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Documents"
        title="Document Workspace"
        description="Documents and bundles across your firm's matters."
        actions={uploadSlot}
      />

      {/* Summary (editorial, not equal cards) */}
      {model ? (
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="text-ink"><strong className="text-2xl tabular-nums">{model.summary.total}</strong> documents</span>
          <span className="text-muted-ink">{model.summary.recent} added this week</span>
          {model.summary.bundleFailures > 0 ? (
            <span className="text-danger">{model.summary.bundleFailures} bundle failure(s)</span>
          ) : null}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form role="search" onSubmit={(e) => { e.preventDefault(); onSearch?.(search); }} className="flex w-full max-w-xs items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-ink" aria-hidden />
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search document name" aria-label="Search documents" className="pl-8" />
          </div>
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Document type">
          {TYPE_TABS.map((t) => {
            const active = (filters.documentType ?? undefined) === t.key;
            return (
              <Link key={t.label} href={hrefFor({ type: t.key ?? null, page: 1 })} aria-current={active ? "true" : undefined}
                className={cn("rounded-full border px-2.5 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", active ? "border-brand text-brand-700" : "border-line text-muted-ink")}>
                {t.label}
              </Link>
            );
          })}
        </div>
      </div>

      {hasFilters ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
          <span>
            Filtered
            {filters.matterId ? " to one matter" : ""}
            {filters.documentType ? ` · ${filters.documentType.replace("_", " ").toLowerCase()}` : ""}
            {filters.query ? ` · "${filters.query}"` : ""}.
          </span>
          <Link href={resetHref} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
            <X className="size-3.5" aria-hidden /> Clear filters
          </Link>
        </div>
      ) : null}

      {model?.degraded ? (
        <InlineAlert variant="warning" title="Partial results">
          Some documents could not be loaded and may be missing. Try again shortly.
        </InlineAlert>
      ) : null}

      {/* Results */}
      {isLoading ? (
        <div className="py-10"><Spinner label="Loading documents" /></div>
      ) : isError ? (
        <InlineAlert variant="danger" title="Unable to load documents">Please try again shortly.</InlineAlert>
      ) : model && model.documents.length > 0 ? (
        <>
          <ul className="space-y-3">
            {model.documents.map((d) => (
              <DocumentCard key={d.id} item={d} onPreview={onPreview} onDownload={onDownload} />
            ))}
          </ul>
          {model.pagination.totalPages > 1 ? (
            <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
              <span className="text-muted-ink">Page {model.pagination.page} of {model.pagination.totalPages} · {model.pagination.total} documents</span>
              <div className="flex gap-2">
                {model.pagination.page > 1 ? (
                  <Button asChild variant="outline" size="sm"><Link href={hrefFor({ page: model.pagination.page - 1 })}>Previous</Link></Button>
                ) : null}
                {model.pagination.page < model.pagination.totalPages ? (
                  <Button asChild variant="outline" size="sm"><Link href={hrefFor({ page: model.pagination.page + 1 })}>Next</Link></Button>
                ) : null}
              </div>
            </nav>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={FileText}
          title={hasFilters ? "No documents match your filters" : "No documents yet"}
          description={hasFilters ? "Try clearing the filters." : "Upload a document from a matter to see it here."}
          action={hasFilters ? (<Button asChild variant="outline" size="sm"><Link href={resetHref}>Clear filters</Link></Button>) : undefined}
        />
      )}

      {/* Bundles */}
      {model && model.bundles.length > 0 ? (
        <section aria-labelledby="bundles-heading" className="pt-2">
          <SectionHeading title="Recent bundles" />
          <h2 id="bundles-heading" className="sr-only">Recent bundles</h2>
          <ul className="space-y-2">
            {model.bundles.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line bg-surface px-4 py-2.5">
                <div className="min-w-0">
                  <Link href={`/matters/${b.matterId}/bundles`} className="break-words text-sm text-ink hover:underline">{b.name}</Link>
                  <div className="text-xs text-muted-ink">{b.matterReference} · {b.documentCount} document(s)</div>
                  {b.failureMessage ? (
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-danger">
                      <AlertTriangle className="size-3" aria-hidden /> {b.failureMessage}
                    </div>
                  ) : null}
                </div>
                <StatusBadge tone={bundleTone[b.status] ?? "neutral"}>{b.status}</StatusBadge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { Spinner } from "@/components/lexsuite/loading";
import { AuthorityCard, type AuthorityCardData } from "@/components/lexsuite/research/authority-card";
import { LoadErrorState, ProviderOutageNotice, NotExhaustiveNotice } from "@/components/lexsuite/research/research-states";

interface ProviderOutcome {
  providerKey: string;
  providerDisplayName: string;
  available: boolean;
  unavailableReason: string | null;
  authorities: AuthorityCardData[];
  total: number;
}
interface SearchResponse {
  entitled: boolean;
  perProvider: ProviderOutcome[];
  conflictingDuplicates: { citation: string; providers: string[] }[];
  notExhaustiveNotice: string;
}

const JURISDICTIONS = ["", "EW", "UK", "SCOTLAND", "NI", "EU", "OTHER"];

export default function SearchAuthoritiesPage() {
  const { apiFetch } = useApi();
  const [queryText, setQueryText] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");

  const search = useMutation<SearchResponse>({
    mutationFn: () =>
      apiFetch("/api/research/search", {
        method: "POST",
        body: JSON.stringify({ queryText, jurisdiction: jurisdiction || undefined }),
      }),
  });

  const data = search.data;
  const unavailable = data?.perProvider.filter((p) => !p.available).map((p) => ({ providerDisplayName: p.providerDisplayName, reason: p.unavailableReason })) ?? [];
  const available = data?.perProvider.filter((p) => p.available) ?? [];

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (queryText.trim()) search.mutate();
        }}
        className="rounded-[var(--radius-card)] border border-line bg-surface p-4"
        aria-label="Search authorities"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="q" className="mb-1 block text-sm font-medium text-ink">Research question or terms</label>
            <input
              id="q"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="e.g. duty of care in negligence"
              className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            />
          </div>
          <div>
            <label htmlFor="j" className="mb-1 block text-sm font-medium text-ink">Jurisdiction</label>
            <select id="j" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              {JURISDICTIONS.map((j) => <option key={j} value={j}>{j || "Any"}</option>)}
            </select>
          </div>
          <button type="submit" disabled={!queryText.trim() || search.isPending} className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <Search className="size-4" aria-hidden /> Search
          </button>
        </div>
      </form>

      {search.isPending ? <Spinner label="Searching authorities" /> : null}
      {search.isError ? <LoadErrorState message={(search.error as Error)?.message} /> : null}

      {data ? (
        <div className="space-y-5">
          <ProviderOutageNotice unavailable={unavailable} />
          <NotExhaustiveNotice>{data.notExhaustiveNotice}</NotExhaustiveNotice>

          {available.length === 0 || available.every((p) => p.authorities.length === 0) ? (
            <EmptyState icon={Search} title="No authorities found" description="Try different terms or jurisdiction. Results are never exhaustive." />
          ) : (
            available.map((provider) => (
              <section key={provider.providerKey} aria-label={`Results from ${provider.providerDisplayName}`}>
                <SectionHeading title={provider.providerDisplayName} description={`${provider.total} result(s) — kept separate by provider`} />
                <div className="space-y-3">
                  {provider.authorities.map((a) => (
                    <AuthorityCard key={a.authorityId} authority={{ ...a, providerDisplayName: provider.providerDisplayName, sourceLabel: a.sourceLabel ?? "FIXTURE" }} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      ) : search.isIdle ? (
        <EmptyState icon={Search} title="Search legal authorities" description="Enter a research question to search the providers your firm is entitled to use. Fixture data is clearly labelled and never presented as live." />
      ) : null}
    </div>
  );
}

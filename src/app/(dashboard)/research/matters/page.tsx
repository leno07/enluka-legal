"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { CitationTreatmentBadge, FullTextBadge, RequestStateBadge } from "@/components/lexsuite/research/research-status";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

interface MatterResearch {
  authorities: { id: string; providerKey: string; title: string; neutralCitation: string | null; court: string | null; jurisdiction: string | null; citationTreatment: string; fullTextAccess: string }[];
  requests: { id: string; questionText: string; state: string }[];
}

export default function AuthoritiesByMatterPage() {
  const { apiFetch } = useApi();
  const [matterId, setMatterId] = useState("");
  const [active, setActive] = useState("");

  const { data, isLoading, isError, error } = useQuery<MatterResearch>({
    queryKey: ["research", "matter", active],
    queryFn: () => apiFetch(`/api/research/matters/${encodeURIComponent(active)}/authorities`),
    enabled: active.length > 0,
  });

  return (
    <div className="space-y-4">
      <SectionHeading title="Authorities by matter" description="Research linked to a matter. Matter-level access is enforced server-side; System Administrators cannot see matter research by platform role alone." />
      <InlineAlert variant="info" title="Matter access required.">
        Enter a matter id you have access to. A matter outside your firm returns a non-disclosing not-found.
      </InlineAlert>

      <form onSubmit={(e) => { e.preventDefault(); setActive(matterId.trim()); }} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="mid" className="mb-1 block text-sm font-medium text-ink">Matter id</label>
          <input id="mid" value={matterId} onChange={(e) => setMatterId(e.target.value)} placeholder="matter identifier" className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" />
        </div>
        <button type="submit" disabled={!matterId.trim()} className="rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Open matter research</button>
      </form>

      {isLoading ? <Spinner label="Loading matter research" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? (
        <div className="space-y-5">
          <section aria-label="Saved authorities">
            <SectionHeading title="Authorities" />
            {data.authorities.length === 0 ? (
              <EmptyState icon={BriefcaseBusiness} title="No authorities on this matter" description="Save authorities from a search to build the matter's research." />
            ) : (
              <ul className="space-y-2">
                {data.authorities.map((a) => (
                  <li key={a.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-3">
                    <p className="text-sm font-medium text-ink">{a.title}</p>
                    <p className="text-xs text-muted-ink">{a.neutralCitation ?? "No citation"}{a.court ? ` · ${a.court}` : ""}</p>
                    <div className="mt-1 flex flex-wrap gap-2"><FullTextBadge state={a.fullTextAccess} /><CitationTreatmentBadge state={a.citationTreatment} /></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label="Research requests for this matter">
            <SectionHeading title="Research requests" />
            {data.requests.length === 0 ? (
              <p className="text-sm text-muted-ink">No research requests on this matter.</p>
            ) : (
              <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
                {data.requests.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 p-3"><span className="min-w-0 truncate text-sm text-ink">{r.questionText}</span><RequestStateBadge state={r.state} /></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

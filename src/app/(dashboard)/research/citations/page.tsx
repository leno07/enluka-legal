"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { CitationTreatmentBadge } from "@/components/lexsuite/research/research-status";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

interface Citation {
  id: string;
  memoId: string;
  neutralCitation: string | null;
  citationTreatment: string;
  quotationProvenance: string | null;
  createdAt: string;
}

export default function CitationReviewPage() {
  const { apiFetch } = useApi();
  const { data, isLoading, isError, error } = useQuery<{ citations: Citation[] }>({ queryKey: ["research", "citations"], queryFn: () => apiFetch("/api/research/citations") });

  return (
    <div className="space-y-4">
      <SectionHeading title="Citation review" description="Citation FORMAT validity is distinct from legal TREATMENT. No authority is shown as good law without an authorised provider or qualified human review." />
      <InlineAlert variant="info" title="Treatment provenance required.">
        Treatment states range from primary-source-located to superseded/negative. Unlocated or invented citations are invalid; inaccessible sources require a manual check.
      </InlineAlert>
      {isLoading ? <Spinner label="Loading citations" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? (
        data.citations.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No citations to review" description="Citations appear here as memos cite authorities." />
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {data.citations.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{c.neutralCitation ?? "No neutral citation"}</p>
                  {c.quotationProvenance ? <p className="text-xs text-muted-ink">{c.quotationProvenance}</p> : null}
                </div>
                <CitationTreatmentBadge state={c.citationTreatment} />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

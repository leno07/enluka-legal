"use client";

import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

interface SavedItem {
  id: string;
  matterId: string | null;
  authorityReferenceId: string;
  note: string | null;
  createdAt: string;
}

export default function SavedResearchPage() {
  const { apiFetch } = useApi();
  const { data, isLoading, isError, error } = useQuery<{ saved: SavedItem[] }>({ queryKey: ["research", "saved"], queryFn: () => apiFetch("/api/research/saved") });

  return (
    <div className="space-y-4">
      <SectionHeading title="Saved research" description="Authorities you have saved to matters. Provider provenance is preserved; no unlicensed full text is stored." />
      {isLoading ? <Spinner label="Loading saved research" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? (
        data.saved.length === 0 ? (
          <EmptyState icon={Bookmark} title="No saved authorities yet" description="Save an authority from a search result to keep it against a matter." />
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {data.saved.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 p-3">
                <span className="min-w-0 truncate text-sm text-ink">{s.note ?? s.authorityReferenceId}</span>
                <span className="text-xs text-muted-ink">{s.matterId ? `Matter ${s.matterId}` : "Unlinked"}</span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { MemoReviewBadge } from "@/components/lexsuite/research/research-status";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

interface Memo {
  id: string;
  matterId: string | null;
  researchQuestion: string;
  jurisdiction: string | null;
  reviewState: string;
  aiGenerated: boolean;
  createdAt: string;
}

export default function ResearchMemosPage() {
  const { apiFetch } = useApi();
  const { data, isLoading, isError, error } = useQuery<{ memos: Memo[] }>({ queryKey: ["research", "memos"], queryFn: () => apiFetch("/api/research/memos") });

  return (
    <div className="space-y-4">
      <SectionHeading title="Research memos" description="Governed, source-linked memos. Every memo is AI-generated, remains REVIEW_REQUIRED until a senior reviewer approves it, and is never a final client opinion." />
      <InlineAlert variant="info" title="Approval is a human decision.">
        Memos cite only human-selected authorities, never claim exhaustiveness or good law, and require the senior-review capability to approve.
      </InlineAlert>
      {isLoading ? <Spinner label="Loading memos" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? (
        data.memos.length === 0 ? (
          <EmptyState icon={FileText} title="No memos awaiting review" description="Draft a memo from selected authorities in Search, or from a research request." />
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {data.memos.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{m.researchQuestion}</p>
                  <p className="text-xs text-muted-ink">
                    {m.jurisdiction ?? "No jurisdiction"} {m.aiGenerated ? "· AI-generated" : ""} {m.matterId ? `· matter ${m.matterId}` : ""}
                  </p>
                </div>
                <MemoReviewBadge state={m.reviewState} />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

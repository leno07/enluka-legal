"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { RequestStateBadge } from "@/components/lexsuite/research/research-status";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";

interface ResearchRequest {
  id: string;
  questionText: string;
  state: string;
  matterId: string | null;
  createdAt: string;
}

export default function ResearchRequestsPage() {
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const [question, setQuestion] = useState("");

  const { data, isLoading, isError, error } = useQuery<{ requests: ResearchRequest[] }>({ queryKey: ["research", "requests"], queryFn: () => apiFetch("/api/research/requests") });
  const create = useMutation({
    mutationFn: () => apiFetch("/api/research/requests", { method: "POST", body: JSON.stringify({ questionText: question }) }),
    onSuccess: () => { setQuestion(""); qc.invalidateQueries({ queryKey: ["research", "requests"] }); },
  });

  return (
    <div className="space-y-4">
      <SectionHeading title="Research requests" description="Requests move through an explicit, server-enforced workflow: requested → assigned → in progress → sources identified → draft ready → review required → approved/rejected → completed/cancelled." />

      <form
        onSubmit={(e) => { e.preventDefault(); if (question.trim()) create.mutate(); }}
        className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="rq" className="mb-1 block text-sm font-medium text-ink">New research request</label>
          <input id="rq" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What is the research question?" className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" />
        </div>
        <button type="submit" disabled={!question.trim() || create.isPending} className="rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Create request</button>
      </form>
      {create.isError ? <LoadErrorState message={(create.error as Error)?.message} /> : null}

      {isLoading ? <Spinner label="Loading requests" /> : null}
      {isError ? <LoadErrorState message={(error as Error)?.message} /> : null}
      {data ? (
        data.requests.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No research requests" description="Create a request above to track a research task." />
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {data.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span className="min-w-0 truncate text-sm text-ink">{r.questionText}</span>
                <RequestStateBadge state={r.state} />
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

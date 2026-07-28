"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Sparkles, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";

interface Candidate {
  id: string; inputName: string; matchedName: string; matchedPartyKind: string;
  matchedReference: string | null; matchType: string; strength: number; status: string; reason: string | null;
}

export default function ConflictCheckPage() {
  const enabled = useFeatureFlag("ai_intake");
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const [enquiry, setEnquiry] = useState("");
  const [checkId, setCheckId] = useState<string | null>(null);

  const candidates = useQuery<{ candidates: Candidate[] }>({
    queryKey: ["conflict-candidates", checkId],
    queryFn: () => apiFetch(`/api/ai/conflict-checks/${checkId}/candidates`),
    enabled: enabled && !!checkId,
  });

  const runCheck = useMutation({
    mutationFn: () => apiFetch("/api/ai/conflict-checks", { method: "POST", body: JSON.stringify({ enquiryText: enquiry }) }) as Promise<{ checkId: string; names: string[]; candidatesCreated: number }>,
    onSuccess: (r) => setCheckId(r.checkId),
  });
  const review = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: "CLEAR" | "CONFLICT" | "WAIVE"; reason?: string }) =>
      apiFetch(`/api/ai/conflict-candidates/${id}/review`, { method: "POST", body: JSON.stringify({ decision, reason }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conflict-candidates", checkId] }),
  });

  if (!enabled) {
    return <div className="p-[var(--space-page)]"><EmptyState icon={ShieldAlert} title="Conflict check is not enabled" /></div>;
  }

  const list = candidates.data?.candidates ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="Intake Conflict Check" description="AI extracts party names from an enquiry; a deterministic search finds potential conflicts; you clear or confirm each one." />
      <div className="flex flex-wrap gap-3 text-xs"><Link href="/ai" className="text-brand hover:underline">AI Launchpad</Link></div>
      <InlineAlert variant="info" title="How this works">
        The AI only extracts names. Matches are found by a deterministic search and are POTENTIAL only. The AI never decides a conflict is cleared — a person does.
      </InlineAlert>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <label className="text-sm">
          <span className="mb-1 block text-muted-ink">Enquiry text</span>
          <textarea value={enquiry} onChange={(e) => setEnquiry(e.target.value)} rows={4} placeholder="Paste the enquiry, naming the prospective client, opponents and related parties..." className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm" />
        </label>
        <button type="button" disabled={!enquiry.trim() || runCheck.isPending} onClick={() => runCheck.mutate()} className="mt-3 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          <Sparkles className="size-4" aria-hidden /> {runCheck.isPending ? "Checking..." : "Run conflict check"}
        </button>
        {runCheck.isError && <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-rose-700"><AlertTriangle className="size-4" aria-hidden /> {(runCheck.error as Error).message}</p>}
        {runCheck.data && <p className="mt-3 text-sm text-muted-ink">Extracted {runCheck.data.names.length} name(s); found {runCheck.data.candidatesCreated} potential match(es).</p>}
      </section>

      {checkId && list.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl">Potential conflicts</h2>
          {list.map((c) => (
            <div key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <span className="font-medium text-ink">{c.inputName}</span>
                  <span className="text-muted-ink"> matches </span>
                  <span className="font-medium text-ink">{c.matchedName}</span>
                  {c.matchedReference && <span className="text-muted-ink"> ({c.matchedReference})</span>}
                </div>
                <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted-ink">{c.matchedPartyKind.replace(/_/g, " ").toLowerCase()} · {c.matchType.toLowerCase()} · {(c.strength * 100).toFixed(0)}%</span>
              </div>
              {c.status !== "REVIEW_REQUIRED" ? (
                <p className={`mt-3 inline-flex items-center gap-1.5 text-sm ${c.status === "CLEARED" ? "text-brand" : "text-rose-700"}`}>
                  {c.status === "CLEARED" ? <CheckCircle2 className="size-4" aria-hidden /> : <ShieldAlert className="size-4" aria-hidden />}
                  {c.status.toLowerCase()}{c.reason ? ` — ${c.reason}` : ""}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={review.isPending} onClick={() => review.mutate({ id: c.id, decision: "CLEAR" })} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
                    <CheckCircle2 className="size-4" aria-hidden /> Clear (no conflict)
                  </button>
                  <button type="button" disabled={review.isPending} onClick={() => { const r = window.prompt("Reason for confirming a conflict:"); if (r) review.mutate({ id: c.id, decision: "CONFLICT", reason: r }); }} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-rose-300 px-3 py-1.5 text-sm text-rose-700 hover:bg-paper disabled:opacity-60">
                    <XCircle className="size-4" aria-hidden /> Confirm conflict
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      {checkId && !candidates.isLoading && list.length === 0 && (
        <p className="text-sm text-muted-ink">No potential conflicts found.</p>
      )}
    </div>
  );
}

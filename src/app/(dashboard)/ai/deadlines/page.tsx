"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Sparkles, CheckCircle2, XCircle, FileText, AlertTriangle } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";

interface Matter { id: string; reference: string; title: string }
interface Candidate {
  id: string;
  obligation: string;
  responsibleParty: string | null;
  triggeringEvent: string | null;
  statedDate: string | null;
  relativeRule: string | null;
  calculatedDate: string | null;
  calculationBasis: string | null;
  confidence: string;
  status: string;
  sourceWording: string;
  createdKeyDateId: string | null;
}

export default function DeadlineStudioPage() {
  const enabled = useFeatureFlag("ai_document_intelligence");
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const [matterId, setMatterId] = useState("");
  const [edited, setEdited] = useState<Record<string, string>>({});

  const matters = useQuery<{ data: Matter[] }>({ queryKey: ["dl-matters"], queryFn: () => apiFetch("/api/matters"), enabled });
  const candidates = useQuery<{ candidates: Candidate[] }>({
    queryKey: ["dl-candidates", matterId],
    queryFn: () => apiFetch(`/api/ai/matters/${matterId}/deadline-candidates`),
    enabled: enabled && !!matterId,
  });

  const extract = useMutation({
    mutationFn: () => apiFetch(`/api/ai/matters/${matterId}/deadline-candidates`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dl-candidates", matterId] }),
  });
  const validate = useMutation({
    mutationFn: ({ id, decision, editedDate }: { id: string; decision: "APPROVE" | "REJECT"; editedDate?: string }) =>
      apiFetch(`/api/ai/deadline-candidates/${id}/validate`, { method: "POST", body: JSON.stringify({ decision, editedDate }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dl-candidates", matterId] }),
  });

  if (!enabled) {
    return (
      <div className="p-[var(--space-page)]">
        <EmptyState icon={CalendarClock} title="Deadline Validation Studio is not enabled" />
      </div>
    );
  }

  const list = candidates.data?.candidates ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="Deadline Validation Studio" description="AI extracts candidate obligations from a court order; the system calculates dates deterministically; you validate each one before a key date is created." />
      <div className="flex flex-wrap gap-3 text-xs">
        <Link href="/ai" className="text-brand hover:underline">AI Launchpad</Link>
        <Link href="/ai/reviews" className="text-brand hover:underline">Action Review</Link>
      </div>

      <InlineAlert variant="info" title="How this works">
        The model never creates a deadline. It extracts the obligation and source wording only. Dates are calculated by deterministic rules, and no key date exists until you approve a candidate.
      </InlineAlert>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-muted-ink">Matter</span>
            <select value={matterId} onChange={(e) => setMatterId(e.target.value)} className="min-w-72 rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm">
              <option value="">Select a matter</option>
              {(matters.data?.data ?? []).map((m) => (<option key={m.id} value={m.id}>{m.reference} — {m.title}</option>))}
            </select>
          </label>
          <button type="button" disabled={!matterId || extract.isPending} onClick={() => extract.mutate()} className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
            <Sparkles className="size-4" aria-hidden /> {extract.isPending ? "Extracting..." : "Extract deadline candidates"}
          </button>
        </div>
        {extract.isError && <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-rose-700"><AlertTriangle className="size-4" aria-hidden /> {(extract.error as Error).message}</p>}
      </section>

      {matterId && list.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl">Candidates</h2>
          {list.map((c) => (
            <div key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium text-ink">{c.obligation}</h3>
                <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted-ink">{c.status.replace(/_/g, " ").toLowerCase()} · {c.confidence.toLowerCase()} confidence</span>
              </div>
              <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs text-muted-ink sm:grid-cols-2">
                {c.responsibleParty && <div><dt className="inline font-medium text-ink">Party: </dt><dd className="inline">{c.responsibleParty}</dd></div>}
                {c.triggeringEvent && <div><dt className="inline font-medium text-ink">Trigger: </dt><dd className="inline">{c.triggeringEvent}</dd></div>}
                <div><dt className="inline font-medium text-ink">Calculated date: </dt><dd className="inline">{c.calculatedDate ?? "unresolved — set a date"}</dd></div>
                {c.relativeRule && <div><dt className="inline font-medium text-ink">Rule: </dt><dd className="inline">{c.relativeRule}</dd></div>}
              </dl>
              <div className="mt-2 flex items-start gap-1.5 rounded-[var(--radius-control)] bg-paper p-2 text-xs text-muted-ink">
                <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span className="italic">&ldquo;{c.sourceWording}&rdquo;</span>
              </div>

              {c.status === "EXECUTED" ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-brand"><CheckCircle2 className="size-4" aria-hidden /> Key date created</p>
              ) : c.status === "REJECTED" ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-ink"><XCircle className="size-4" aria-hidden /> Rejected</p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={edited[c.id] ?? (c.calculatedDate ?? "")}
                    onChange={(e) => setEdited((s) => ({ ...s, [c.id]: e.target.value }))}
                    className="rounded-[var(--radius-control)] border border-line bg-white px-3 py-1.5 text-sm"
                  />
                  <button type="button" disabled={validate.isPending} onClick={() => validate.mutate({ id: c.id, decision: "APPROVE", editedDate: edited[c.id] || c.calculatedDate || undefined })} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
                    <CheckCircle2 className="size-4" aria-hidden /> Approve &amp; create key date
                  </button>
                  <button type="button" disabled={validate.isPending} onClick={() => validate.mutate({ id: c.id, decision: "REJECT" })} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-3 py-1.5 text-sm text-ink hover:bg-paper disabled:opacity-60">
                    <XCircle className="size-4" aria-hidden /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      {matterId && !candidates.isLoading && list.length === 0 && (
        <p className="text-sm text-muted-ink">No candidates yet. Index a court order for this matter, then extract.</p>
      )}
    </div>
  );
}

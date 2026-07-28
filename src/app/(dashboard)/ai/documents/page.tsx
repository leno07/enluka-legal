"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileSearch, Sparkles, CheckCircle2, XCircle, FileText, AlertTriangle } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";

interface Matter { id: string; reference: string; title: string }
interface IndexedDoc { documentId: string; documentVersionId: string; fileName: string; chunks: number }
interface Candidate {
  id: string; type: string; label: string; detail: string | null; confidence: string; status: string;
  sourceLocator: string | null; sourceWording: string; resultRef: string | null;
}

export default function DocumentIntelligencePage() {
  const enabled = useFeatureFlag("ai_document_intelligence");
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const [matterId, setMatterId] = useState("");
  const [doc, setDoc] = useState<IndexedDoc | null>(null);

  const matters = useQuery<{ data: Matter[] }>({ queryKey: ["di-matters"], queryFn: () => apiFetch("/api/matters"), enabled });
  const docs = useQuery<{ documents: IndexedDoc[] }>({
    queryKey: ["di-docs", matterId],
    queryFn: () => apiFetch(`/api/ai/matters/${matterId}/indexed-documents`),
    enabled: enabled && !!matterId,
  });
  const candidates = useQuery<{ candidates: Candidate[] }>({
    queryKey: ["di-candidates", doc?.documentVersionId],
    queryFn: () => apiFetch(`/api/ai/documents/${doc!.documentVersionId}/candidates`),
    enabled: enabled && !!doc,
  });

  const analyze = useMutation({
    mutationFn: () => apiFetch(`/api/ai/documents/${doc!.documentVersionId}/candidates`, { method: "POST", body: JSON.stringify({ matterId, documentId: doc!.documentId }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["di-candidates", doc?.documentVersionId] }),
  });
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "ACCEPT" | "REJECT" }) =>
      apiFetch(`/api/ai/document-candidates/${id}/review`, { method: "POST", body: JSON.stringify({ decision }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["di-candidates", doc?.documentVersionId] }),
  });

  if (!enabled) {
    return <div className="p-[var(--space-page)]"><EmptyState icon={FileSearch} title="Document Intelligence is not enabled" /></div>;
  }

  const list = candidates.data?.candidates ?? [];
  const indexed = docs.data?.documents ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="Document Intelligence" description="AI extracts atomic facts and actions from a document; you verify each one beside its source before anything is recorded." />
      <div className="flex flex-wrap gap-3 text-xs">
        <Link href="/ai" className="text-brand hover:underline">AI Launchpad</Link>
        <Link href="/ai/reviews" className="text-brand hover:underline">Action Review</Link>
      </div>
      <InlineAlert variant="info" title="How this works">
        The model extracts atomic candidates with their source wording. It changes nothing. Accepting a candidate records it (a classification updates the document; other facts are saved as a matter note).
      </InlineAlert>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-muted-ink">Matter</span>
            <select value={matterId} onChange={(e) => { setMatterId(e.target.value); setDoc(null); }} className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm">
              <option value="">Select a matter</option>
              {(matters.data?.data ?? []).map((m) => (<option key={m.id} value={m.id}>{m.reference} — {m.title}</option>))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-muted-ink">Indexed document</span>
            <select
              value={doc?.documentVersionId ?? ""}
              onChange={(e) => setDoc(indexed.find((d) => d.documentVersionId === e.target.value) ?? null)}
              disabled={!matterId || indexed.length === 0}
              className="w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm disabled:opacity-60"
            >
              <option value="">{indexed.length === 0 ? "No indexed documents" : "Select a document"}</option>
              {indexed.map((d) => (<option key={d.documentVersionId} value={d.documentVersionId}>{d.fileName} ({d.chunks} chunk{d.chunks === 1 ? "" : "s"})</option>))}
            </select>
          </label>
        </div>
        <button type="button" disabled={!doc || analyze.isPending} onClick={() => analyze.mutate()} className="mt-3 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          <Sparkles className="size-4" aria-hidden /> {analyze.isPending ? "Analysing..." : "Analyse document"}
        </button>
        {analyze.isError && <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-rose-700"><AlertTriangle className="size-4" aria-hidden /> {(analyze.error as Error).message}</p>}
      </section>

      {doc && list.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-xl">Candidates</h2>
          {list.map((c) => (
            <div key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-ink">{c.type.replace(/_/g, " ").toLowerCase()}</span>
                  <span className="ml-2 font-medium text-ink">{c.label}</span>
                </div>
                <span className="text-[11px] text-muted-ink">{c.confidence.toLowerCase()} confidence · {c.status.replace(/_/g, " ").toLowerCase()}</span>
              </div>
              {c.detail && <p className="mt-1 text-sm text-muted-ink">{c.detail}</p>}
              <div className="mt-2 flex items-start gap-1.5 rounded-[var(--radius-control)] bg-paper p-2 text-xs text-muted-ink">
                <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span className="italic">&ldquo;{c.sourceWording}&rdquo;</span>
              </div>
              {c.status === "EXECUTED" ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-brand"><CheckCircle2 className="size-4" aria-hidden /> Recorded</p>
              ) : c.status === "REJECTED" ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-ink"><XCircle className="size-4" aria-hidden /> Rejected</p>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={review.isPending} onClick={() => review.mutate({ id: c.id, decision: "ACCEPT" })} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
                    <CheckCircle2 className="size-4" aria-hidden /> Accept
                  </button>
                  <button type="button" disabled={review.isPending} onClick={() => review.mutate({ id: c.id, decision: "REJECT" })} className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-3 py-1.5 text-sm text-ink hover:bg-paper disabled:opacity-60">
                    <XCircle className="size-4" aria-hidden /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
      {doc && !candidates.isLoading && list.length === 0 && (
        <p className="text-sm text-muted-ink">No candidates yet. Click &ldquo;Analyse document&rdquo;.</p>
      )}
    </div>
  );
}

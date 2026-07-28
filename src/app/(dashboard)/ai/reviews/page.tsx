"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Sparkles, FileText, ClipboardCheck } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Pending { artifactId: string; runId: string; task: string; matterId: string | null; createdAt: string }
interface Detail {
  artifactId: string;
  task: string;
  matterId: string | null;
  reviewState: string;
  allowActionProposal: boolean;
  content: Record<string, unknown> & { summary?: string; answer?: string; keyPoints?: string[]; evidenceAvailable?: boolean };
  citations: { sourceTitle: string; locator: string; excerpt?: string }[];
  provenance: { promptKey: string; promptVersion: number; modelKey: string; provider: string | null; risk: string; generatedAt: string };
}

export default function AiReviewsPage() {
  const enabled = useFeatureFlag("private_matter_ai");
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);

  const queue = useQuery<{ pending: Pending[] }>({
    queryKey: ["ai-reviews"],
    queryFn: () => apiFetch("/api/ai/reviews"),
    enabled,
  });
  const detail = useQuery<Detail>({
    queryKey: ["ai-artifact", selected],
    queryFn: () => apiFetch(`/api/ai/artifacts/${selected}`),
    enabled: enabled && !!selected,
  });

  const [savedNote, setSavedNote] = useState(false);

  const review = useMutation({
    mutationFn: ({ artifactId, decision }: { artifactId: string; decision: "APPROVE" | "REJECT" }) =>
      apiFetch(`/api/ai/artifacts/${artifactId}/review`, { method: "POST", body: JSON.stringify({ decision }) }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["ai-reviews"] });
      if (variables.decision === "REJECT") {
        setSelected(null);
      } else {
        // Keep the artifact open so an approved proposal can be actioned.
        qc.invalidateQueries({ queryKey: ["ai-artifact", variables.artifactId] });
      }
    },
  });

  const accept = useMutation({
    mutationFn: (artifactId: string) =>
      apiFetch(`/api/ai/artifacts/${artifactId}/accept`, {
        method: "POST",
        body: JSON.stringify({ actionType: "SAVE_AS_MATTER_NOTE" }),
      }),
    onSuccess: () => setSavedNote(true),
  });

  if (!enabled) {
    return (
      <div className="p-[var(--space-page)]">
        <EmptyState icon={ClipboardCheck} title="AI review is not enabled" />
      </div>
    );
  }
  if (queue.isLoading) return <PageLoading label="Loading review queue" />;

  const pending = queue.data?.pending ?? [];
  const d = detail.data;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="Action Review" description="Approve or reject AI results before they are relied upon. Approval records your decision; it never performs an action itself." />
      <div className="flex flex-wrap gap-3 text-xs">
        <Link href="/ai" className="text-brand hover:underline">AI Launchpad</Link>
        <Link href="/ai/governance" className="text-brand hover:underline">AI Governance Centre</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <h2 className="mb-3 font-serif text-lg">Awaiting review ({pending.length})</h2>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-ink">Nothing is awaiting review.</p>
          ) : (
            <ul className="space-y-1.5">
              {pending.map((p) => (
                <li key={p.artifactId}>
                  <button
                    type="button"
                    onClick={() => { setSelected(p.artifactId); setSavedNote(false); }}
                    className={`w-full rounded-[var(--radius-control)] border px-3 py-2 text-left text-sm transition-colors ${selected === p.artifactId ? "border-brand bg-paper" : "border-line hover:bg-paper"}`}
                  >
                    <div className="font-medium text-ink">{p.task.replace(/_/g, " ").toLowerCase()}</div>
                    <div className="text-xs text-muted-ink">{new Date(p.createdAt).toLocaleString("en-GB")}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          {!selected ? (
            <p className="text-sm text-muted-ink">Select an item to review it.</p>
          ) : detail.isLoading ? (
            <p className="text-sm text-muted-ink">Loading...</p>
          ) : detail.isError || !d ? (
            <InlineAlert variant="danger" title="Unable to load this artifact">It may already have been reviewed.</InlineAlert>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"><Sparkles className="size-3.5" aria-hidden /> AI-generated</span>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted-ink">Risk: {d.provenance.risk}</span>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted-ink">{d.task.replace(/_/g, " ").toLowerCase()}</span>
              </div>

              {d.content.summary && <p className="text-sm leading-relaxed text-ink">{d.content.summary}</p>}
              {d.content.answer && <p className="text-sm leading-relaxed text-ink">{d.content.answer}</p>}
              {Array.isArray(d.content.keyPoints) && d.content.keyPoints.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
                  {d.content.keyPoints.map((k, i) => <li key={i}>{k}</li>)}
                </ul>
              )}
              {d.content.evidenceAvailable === false && (
                <p className="mt-2 text-sm text-brass">The model reported that no supporting evidence was available.</p>
              )}

              <div className="mt-4">
                <h4 className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-ink"><FileText className="size-3.5" aria-hidden /> Sources</h4>
                {d.citations.length > 0 ? (
                  <ul className="mt-1 space-y-1 text-xs text-muted-ink">
                    {d.citations.map((c, i) => <li key={i}><span className="text-ink">{c.sourceTitle}</span> · {c.locator}</li>)}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-muted-ink">No sources — treat as unevidenced.</p>
                )}
              </div>

              <p className="mt-3 border-t border-line pt-2 text-xs text-muted-ink">
                {d.provenance.promptKey} v{d.provenance.promptVersion} · {d.provenance.modelKey} · {d.provenance.provider ?? "n/a"} · {new Date(d.provenance.generatedAt).toLocaleString("en-GB")}
              </p>

              {(review.isError || accept.isError) && (
                <p className="mt-3 text-sm text-rose-700">{((review.error || accept.error) as Error)?.message}</p>
              )}

              {d.reviewState === "REVIEW_REQUIRED" ? (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ artifactId: d.artifactId, decision: "APPROVE" })}
                    className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="size-4" aria-hidden /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ artifactId: d.artifactId, decision: "REJECT" })}
                    className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-paper disabled:opacity-60"
                  >
                    <XCircle className="size-4" aria-hidden /> Reject
                  </button>
                </div>
              ) : d.reviewState === "APPROVED" ? (
                <div className="mt-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-sm text-brand"><CheckCircle2 className="size-4" aria-hidden /> Approved</p>
                  {savedNote ? (
                    <p className="text-sm text-muted-ink">Saved as a matter note.</p>
                  ) : d.allowActionProposal ? (
                    <button
                      type="button"
                      disabled={accept.isPending}
                      onClick={() => accept.mutate(d.artifactId)}
                      className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-brand px-4 py-2 text-sm font-medium text-brand hover:bg-paper disabled:opacity-60"
                    >
                      <FileText className="size-4" aria-hidden /> {accept.isPending ? "Saving..." : "Save as matter note"}
                    </button>
                  ) : (
                    <p className="text-xs text-muted-ink">This result is informational only and cannot be actioned.</p>
                  )}
                </div>
              ) : (
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-ink"><XCircle className="size-4" aria-hidden /> Rejected</p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

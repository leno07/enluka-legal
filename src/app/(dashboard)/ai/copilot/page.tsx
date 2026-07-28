"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MessageSquare, Sparkles, FileText, AlertTriangle, ShieldCheck } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";

interface Matter { id: string; reference: string; title: string }
interface Turn {
  question: string;
  answer: string;
  evidenceAvailable: boolean;
  citations: { sourceTitle: string; locator: string }[];
  reviewState: string;
  provenance: { promptKey: string; promptVersion: number; modelKey: string; provider: string; generatedAt: string };
}
interface AskResponse {
  sessionId: string;
  answer: string;
  evidenceAvailable: boolean;
  citations: { sourceTitle: string; locator: string }[];
  reviewState: string;
  provenance: Turn["provenance"];
}

export default function MatterCopilotPage() {
  const enabled = useFeatureFlag("ai_matter_copilot");
  const { apiFetch } = useApi();
  const [matterId, setMatterId] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);

  const matters = useQuery<{ data: Matter[] }>({
    queryKey: ["copilot-matters"],
    queryFn: () => apiFetch("/api/matters"),
    enabled,
  });

  const ask = useMutation({
    mutationFn: (q: string) =>
      apiFetch("/api/ai/copilot", {
        method: "POST",
        body: JSON.stringify({ matterId, question: q, sessionId: sessionId ?? undefined }),
      }) as Promise<AskResponse>,
    onSuccess: (r, q) => {
      setSessionId(r.sessionId);
      setTurns((t) => [
        ...t,
        { question: q, answer: r.answer, evidenceAvailable: r.evidenceAvailable, citations: r.citations, reviewState: r.reviewState, provenance: r.provenance },
      ]);
      setQuestion("");
    },
  });

  if (!enabled) {
    return (
      <div className="p-[var(--space-page)]">
        <EmptyState icon={MessageSquare} title="Matter Copilot is not enabled" description="Ask your administrator to enable it under Private Matter AI." />
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (matterId && question.trim()) ask.mutate(question.trim());
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="Matter Copilot" description="Ask questions about a matter. Answers come only from the matter's authorised sources and must be verified by a person." />

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Link href="/ai" className="text-brand hover:underline">AI Launchpad</Link>
        <Link href="/ai/governance" className="text-brand hover:underline">AI Governance Centre</Link>
        <span className="inline-flex items-center gap-1.5 text-muted-ink"><ShieldCheck className="size-3.5" aria-hidden /> Source-linked · human review required</span>
      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <label className="text-sm">
          <span className="mb-1 block text-muted-ink">Matter</span>
          <select
            value={matterId}
            onChange={(e) => { setMatterId(e.target.value); setSessionId(null); setTurns([]); }}
            className="min-w-72 rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm"
          >
            <option value="">Select a matter</option>
            {(matters.data?.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>{m.reference} — {m.title}</option>
            ))}
          </select>
        </label>
      </section>

      {turns.length === 0 && matterId && (
        <InlineAlert variant="info" title="Ask about this matter">
          Answers are drawn only from documents indexed for this matter. If nothing is indexed, the Copilot will say the evidence is unavailable rather than guess.
        </InlineAlert>
      )}

      <div className="space-y-4">
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <div className="ml-auto max-w-[85%] rounded-[var(--radius-card)] bg-brand/10 px-4 py-2.5 text-sm text-ink">{t.question}</div>
            <div className="max-w-[90%] rounded-[var(--radius-card)] border border-line bg-surface p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"><Sparkles className="size-3.5" aria-hidden /> AI-generated</span>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted-ink">Review: {t.reviewState.replace(/_/g, " ").toLowerCase()}</span>
                {!t.evidenceAvailable && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brass/15 px-2.5 py-1 text-xs text-brass"><AlertTriangle className="size-3.5" aria-hidden /> No supporting evidence</span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-ink">{t.answer}</p>
              {t.citations.length > 0 && (
                <div className="mt-3">
                  <h4 className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-ink"><FileText className="size-3.5" aria-hidden /> Sources</h4>
                  <ul className="mt-1 space-y-1 text-xs text-muted-ink">
                    {t.citations.map((c, ci) => <li key={ci}><span className="text-ink">{c.sourceTitle}</span> · {c.locator}</li>)}
                  </ul>
                </div>
              )}
              <p className="mt-3 border-t border-line pt-2 text-xs text-muted-ink">
                {t.provenance.promptKey} v{t.provenance.promptVersion} · {t.provenance.modelKey} · {t.provenance.provider}. Verify before use.
              </p>
            </div>
          </div>
        ))}
      </div>

      {ask.isError && (
        <p className="inline-flex items-center gap-1.5 text-sm text-rose-700"><AlertTriangle className="size-4" aria-hidden /> {(ask.error as Error).message}</p>
      )}

      <form onSubmit={submit} className="sticky bottom-4 flex items-end gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-[var(--shadow-soft)]">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={matterId ? "Ask a question about this matter..." : "Select a matter first"}
          disabled={!matterId || ask.isPending}
          rows={2}
          className="flex-1 resize-none rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={!matterId || !question.trim() || ask.isPending}
          className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
        >
          <Sparkles className="size-4" aria-hidden />
          {ask.isPending ? "Thinking..." : "Ask"}
        </button>
      </form>
    </div>
  );
}

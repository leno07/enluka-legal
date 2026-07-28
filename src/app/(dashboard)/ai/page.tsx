"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Sparkles, ShieldCheck, FileText, AlertTriangle, ScrollText, ClipboardCheck, MessageSquare, CalendarClock, FileSearch, ShieldAlert } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Suggestion {
  task: string;
  promptKey: string;
  label: string;
  risk: string;
  executable: boolean;
  humanReviewRequired: boolean;
}
interface LaunchpadState {
  disabled: boolean;
  disabledReason?: string;
  providerAvailable: boolean;
  suggestions: Suggestion[];
  recentArtifacts: { id: string; task: string; reviewState: string; createdAt: string; runId: string }[];
  pendingReviewCount: number;
  privacyNote: string;
}
interface Matter { id: string; reference: string; title: string }
interface RunResult {
  runId: string;
  reviewState: string;
  risk: string;
  output: { summary: string; keyPoints: string[]; openQuestions: string[] };
  citations: { sourceTitle: string; locator: string; excerpt?: string }[];
  provenance: { promptKey: string; promptVersion: number; modelKey: string; provider: string; generatedAt: string };
}

export default function AiLaunchpadPage() {
  const enabled = useFeatureFlag("ai_launchpad");
  const intakeEnabled = useFeatureFlag("ai_intake");
  const { apiFetch } = useApi();
  const [matterId, setMatterId] = useState<string>("");
  const [result, setResult] = useState<RunResult | null>(null);

  const state = useQuery<LaunchpadState>({
    queryKey: ["ai-launchpad"],
    queryFn: () => apiFetch("/api/ai/launchpad?surface=default"),
    enabled,
  });
  const matters = useQuery<{ data: Matter[] }>({
    queryKey: ["ai-matters"],
    queryFn: () => apiFetch("/api/matters"),
    enabled,
  });

  const run = useMutation({
    mutationFn: (mId: string) =>
      apiFetch("/api/ai/runs", {
        method: "POST",
        body: JSON.stringify({ task: "MATTER_SUMMARY", promptKey: "matter_summary_v1", matterId: mId }),
      }) as Promise<RunResult>,
    onSuccess: (r) => setResult(r),
  });

  if (!enabled) {
    return (
      <div className="p-[var(--space-page)]">
        <EmptyState icon={Sparkles} title="Enluka AI Launchpad is not enabled" description="Ask your administrator to enable Private Matter AI." />
      </div>
    );
  }
  if (state.isLoading) return <PageLoading label="Loading the AI Launchpad" />;

  const s = state.data;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Enluka AI"
        title="AI Launchpad"
        description="Governed, source-linked assistance. Every result is verified by a person before it is relied upon."
      />

      {s?.disabled ? (
        <InlineAlert variant="danger" title="AI is temporarily disabled">
          {s.disabledReason ?? "AI is disabled by an administrator."}
        </InlineAlert>
      ) : (
        <>
          <InlineAlert variant="info" title="How this works">
            {s?.privacyNote}
          </InlineAlert>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${s?.providerAvailable ? "bg-brand/10 text-brand" : "bg-paper text-muted-ink"}`}>
              <ShieldCheck className="size-3.5" aria-hidden />
              Provider {s?.providerAvailable ? "available" : "not configured (safe preview)"}
            </span>
            <Link href="/ai/copilot" className="inline-flex items-center gap-1.5 text-brand hover:underline">
              <MessageSquare className="size-3.5" aria-hidden />
              Matter Copilot
            </Link>
            <Link href="/ai/deadlines" className="inline-flex items-center gap-1.5 text-brand hover:underline">
              <CalendarClock className="size-3.5" aria-hidden />
              Deadline Validation Studio
            </Link>
            <Link href="/ai/documents" className="inline-flex items-center gap-1.5 text-brand hover:underline">
              <FileSearch className="size-3.5" aria-hidden />
              Document Intelligence
            </Link>
            {intakeEnabled && (
              <Link href="/ai/conflicts" className="inline-flex items-center gap-1.5 text-brand hover:underline">
                <ShieldAlert className="size-3.5" aria-hidden />
                Conflict Check
              </Link>
            )}
            <Link href="/ai/governance" className="inline-flex items-center gap-1.5 text-brand hover:underline">
              <ScrollText className="size-3.5" aria-hidden />
              AI Governance Centre
            </Link>
            <Link href="/ai/reviews" className="inline-flex items-center gap-1.5 text-brand hover:underline">
              <ClipboardCheck className="size-3.5" aria-hidden />
              Action Review{(s?.pendingReviewCount ?? 0) > 0 ? ` (${s?.pendingReviewCount} awaiting)` : ""}
            </Link>
          </div>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-3 font-serif text-lg">Suggested tasks</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {s?.suggestions.map((sug) => (
                <li key={sug.promptKey} className="rounded-[var(--radius-control)] border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">{sug.label}</span>
                    <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted-ink">{sug.risk}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-ink">
                    {sug.executable ? "Available now" : "Registered, arriving soon"}
                    {sug.humanReviewRequired ? " · human review required" : ""}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-3 font-serif text-lg">Summarise a matter from its sources</h2>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block text-muted-ink">Matter</span>
                <select
                  value={matterId}
                  onChange={(e) => setMatterId(e.target.value)}
                  className="min-w-64 rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select a matter</option>
                  {(matters.data?.data ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.reference} — {m.title}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!matterId || run.isPending}
                onClick={() => run.mutate(matterId)}
                className="inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
              >
                <Sparkles className="size-4" aria-hidden />
                {run.isPending ? "Generating..." : "Generate summary"}
              </button>
            </div>
            {run.isError && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-rose-700">
                <AlertTriangle className="size-4" aria-hidden />
                {(run.error as Error).message}
              </p>
            )}
          </section>

          {result && (
            <section className="rounded-[var(--radius-card)] border border-brand/40 bg-surface p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand">
                  <Sparkles className="size-3.5" aria-hidden />
                  AI-generated
                </span>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted-ink">Review: {result.reviewState.replace(/_/g, " ").toLowerCase()}</span>
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted-ink">Risk: {result.risk}</span>
              </div>
              <h3 className="font-serif text-lg">Draft matter summary</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink">{result.output.summary}</p>
              {result.output.keyPoints.length > 0 && (
                <div className="mt-3">
                  <h4 className="text-xs uppercase tracking-wide text-muted-ink">Key points</h4>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink">
                    {result.output.keyPoints.map((k, i) => <li key={i}>{k}</li>)}
                  </ul>
                </div>
              )}
              <div className="mt-4">
                <h4 className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-ink">
                  <FileText className="size-3.5" aria-hidden /> Sources
                </h4>
                {result.citations.length > 0 ? (
                  <ul className="mt-1 space-y-1 text-xs text-muted-ink">
                    {result.citations.map((c, i) => (
                      <li key={i}><span className="text-ink">{c.sourceTitle}</span> · {c.locator}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-muted-ink">No sources were available; treat this as unevidenced.</p>
                )}
              </div>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted-ink">
                Prompt {result.provenance.promptKey} v{result.provenance.promptVersion} · model {result.provenance.modelKey} · {result.provenance.provider} · {new Date(result.provenance.generatedAt).toLocaleString("en-GB")}. Verify before use.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

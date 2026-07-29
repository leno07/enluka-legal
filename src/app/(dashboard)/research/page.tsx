"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText, ClipboardList, ScrollText, Bookmark, ServerCog } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Spinner } from "@/components/lexsuite/loading";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { LoadErrorState } from "@/components/lexsuite/research/research-states";
import { MemoReviewBadge, RequestStateBadge, ProviderStatusBadge } from "@/components/lexsuite/research/research-status";

interface HomeData {
  memos: { id: string; researchQuestion: string; reviewState: string; matterId: string | null }[];
  requests: { id: string; questionText: string; state: string }[];
  providers: { providerKey: string; providerDisplayName: string; status: string }[];
  saved: { id: string }[];
}

function Tile({ href, icon: Icon, title, value, hint }: { href: string; icon: typeof FileText; title: string; value: string; hint: string }) {
  return (
    <Link href={href} className="rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <div className="flex items-center gap-2 text-muted-ink"><Icon className="size-4" aria-hidden /><span className="text-sm">{title}</span></div>
      <p className="mt-2 font-serif text-2xl text-ink">{value}</p>
      <p className="text-xs text-muted-ink">{hint}</p>
    </Link>
  );
}

export default function ResearchHomePage() {
  const { apiFetch } = useApi();
  const memos = useQuery<{ memos: HomeData["memos"] }>({ queryKey: ["research", "memos"], queryFn: () => apiFetch("/api/research/memos") });
  const requests = useQuery<{ requests: HomeData["requests"] }>({ queryKey: ["research", "requests"], queryFn: () => apiFetch("/api/research/requests") });
  const providers = useQuery<{ providers: HomeData["providers"] }>({ queryKey: ["research", "providers"], queryFn: () => apiFetch("/api/research/providers") });
  const saved = useQuery<{ saved: HomeData["saved"] }>({ queryKey: ["research", "saved"], queryFn: () => apiFetch("/api/research/saved") });

  const loading = memos.isLoading || requests.isLoading || providers.isLoading || saved.isLoading;
  const anyError = memos.isError || requests.isError || providers.isError || saved.isError;

  const pendingMemos = memos.data?.memos ?? [];
  const openRequests = requests.data?.requests ?? [];
  const unavailableProviders = (providers.data?.providers ?? []).filter((p) => p.status !== "AVAILABLE" && p.status !== "LIMITED");

  if (loading) return <Spinner label="Loading research home" />;
  if (anyError) return <LoadErrorState />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile href="/research/memos" icon={FileText} title="Memos awaiting review" value={String(pendingMemos.length)} hint="Require senior review" />
        <Tile href="/research/requests" icon={ClipboardList} title="Open requests" value={String(openRequests.length)} hint="Assigned or in progress" />
        <Tile href="/research/saved" icon={Bookmark} title="Saved authorities" value={String(saved.data?.saved.length ?? 0)} hint="Across your matters" />
        <Tile href="/research/providers" icon={ServerCog} title="Providers restricted" value={String(unavailableProviders.length)} hint="Entitlement / configuration" />
      </div>

      <section aria-label="Memos requiring review">
        <SectionHeading title="Memos requiring review" action={<Link href="/research/memos" className="text-sm text-brand-700 hover:underline">View all</Link>} />
        {pendingMemos.length === 0 ? (
          <p className="text-sm text-muted-ink">No memos are awaiting review.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {pendingMemos.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 p-3">
                <span className="min-w-0 truncate text-sm text-ink"><ScrollText className="mr-2 inline size-4 text-muted-ink" aria-hidden />{m.researchQuestion}</span>
                <MemoReviewBadge state={m.reviewState} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Active research requests">
        <SectionHeading title="Active research requests" action={<Link href="/research/requests" className="text-sm text-brand-700 hover:underline">View all</Link>} />
        {openRequests.length === 0 ? (
          <p className="text-sm text-muted-ink">No active research requests.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
            {openRequests.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-3">
                <span className="min-w-0 truncate text-sm text-ink">{r.questionText}</span>
                <RequestStateBadge state={r.state} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {unavailableProviders.length > 0 ? (
        <section aria-label="Restricted providers">
          <SectionHeading title="Restricted providers" />
          <ul className="flex flex-wrap gap-2">
            {unavailableProviders.map((p) => (
              <li key={p.providerKey} className="flex items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1 text-sm">
                {p.providerDisplayName} <ProviderStatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

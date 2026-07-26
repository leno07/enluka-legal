"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, FileText, Gavel, Scale, Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { eventStatus, formatDate, MATTER_STATUS_LABEL, useDocumentDownload } from "../../_shared";

interface TimelineEvent {
  kind: "key-date" | "direction";
  title: string;
  description?: string;
  dueDate: string;
  status: string;
}

interface MatterDetail {
  matter: {
    reference: string;
    title: string;
    status: string;
    court?: string;
    caseNumber?: string;
    description?: string;
    openedAt: string;
    updatedAt: string;
  };
  team: { role: string; name: string }[];
  timeline: TimelineEvent[];
  documents: { id: string; fileName: string; category: string; uploadedAt: string }[];
}

export function MatterView({ matterId }: { matterId: string }) {
  const router = useRouter();
  const { apiFetch } = useApi();
  const { user, isLoading: authLoading, logout } = useAuth();
  const download = useDocumentDownload();

  const query = useQuery<MatterDetail>({
    queryKey: ["portal-matter", matterId],
    queryFn: () => apiFetch(`/api/portal/matters/${matterId}`),
    enabled: !authLoading && !!user,
    retry: false,
  });

  useEffect(() => {
    if (!authLoading && user && user.role !== "CLIENT") router.replace("/dashboard");
  }, [authLoading, user, router]);

  const data = query.data;

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/portal" className="flex items-center gap-2.5 rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <span className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-brand text-white">
              <Scale className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block font-serif text-lg">Enluka LexSuite</span>
              <span className="block text-xs text-muted-ink">Client portal</span>
            </span>
          </Link>
          <button type="button" onClick={() => logout()} className="rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            Sign out
          </button>
        </div>
      </header>

      <main id="content" className="mx-auto max-w-4xl space-y-8 px-5 py-8">
        <Link href="/portal" className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          <ArrowLeft className="size-4" aria-hidden />
          Back to your portal
        </Link>

        {query.isLoading ? (
          <p className="text-sm text-muted-ink">Loading this matter...</p>
        ) : query.isError || !data ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
            <h1 className="font-serif text-xl">Matter not found</h1>
            <p className="mt-2 text-sm text-muted-ink">This matter is not available on your portal. Please return to your portal.</p>
          </div>
        ) : (
          <>
            <section>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-ink">{data.matter.reference}</span>
                <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs text-ink">{MATTER_STATUS_LABEL[data.matter.status] ?? data.matter.status}</span>
              </div>
              <h1 className="mt-1 font-serif text-2xl sm:text-3xl">{data.matter.title}</h1>
              {data.matter.description && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-ink">{data.matter.description}</p>}
              <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
                <Detail label="Court" value={data.matter.court} icon={<Gavel className="size-4 text-brand" aria-hidden />} />
                <Detail label="Case number" value={data.matter.caseNumber} />
                <Detail label="Opened" value={formatDate(data.matter.openedAt)} />
                <Detail label="Last updated" value={formatDate(data.matter.updatedAt)} />
              </dl>
            </section>

            <section aria-labelledby="timeline-heading">
              <h2 id="timeline-heading" className="mb-4 font-serif text-xl">Progress and key dates</h2>
              {data.timeline.length > 0 ? (
                <ol className="relative space-y-5 border-l border-line pl-6">
                  {data.timeline.map((e, i) => {
                    const tone = eventStatus(e.status);
                    return (
                      <li key={i} className="relative">
                        <span className="absolute -left-[27px] top-1 size-3 rounded-full border-2 border-surface bg-brand" aria-hidden />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-ink">{e.title}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] ${tone.className}`}>{tone.label}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-muted-ink">
                          {formatDate(e.dueDate)}
                          {e.kind === "direction" && " · court direction"}
                        </div>
                        {e.description && <p className="mt-1 text-sm text-muted-ink">{e.description}</p>}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">No key dates are scheduled yet. Your legal team will update this as your matter progresses.</p>
              )}
            </section>

            <section aria-labelledby="team-heading">
              <div className="mb-3 flex items-center gap-2">
                <Users className="size-5 text-brand" aria-hidden />
                <h2 id="team-heading" className="font-serif text-xl">Your legal team</h2>
              </div>
              {data.team.length > 0 ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {data.team.map((t) => (
                    <li key={t.role} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
                      <div className="text-xs uppercase tracking-wide text-muted-ink">{t.role}</div>
                      <div className="mt-0.5 font-medium text-ink">{t.name}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-ink">Your legal team will be listed here shortly.</p>
              )}
            </section>

            <section aria-labelledby="docs-heading">
              <div className="mb-3 flex items-center gap-2">
                <FileText className="size-5 text-brand" aria-hidden />
                <h2 id="docs-heading" className="font-serif text-xl">Documents on this matter</h2>
              </div>
              {download.error && <p className="mb-2 text-sm text-rose-700">{download.error}</p>}
              {data.documents.length > 0 ? (
                <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
                  {data.documents.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm text-ink">{d.fileName}</div>
                        <div className="text-xs text-muted-ink">{String(d.category).replace(/_/g, " ")} · {formatDate(d.uploadedAt)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => download.open(d.id)}
                        disabled={download.pendingId === d.id}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-3 py-1.5 text-xs text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
                      >
                        <Download className="size-3.5" aria-hidden />
                        {download.pendingId === d.id ? "Opening..." : "Open"}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">No documents have been shared on this matter yet.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function Detail({ label, value, icon }: { label: string; value?: string; icon?: React.ReactNode }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2">
      {icon}
      <div>
        <dt className="text-xs uppercase tracking-wide text-muted-ink">{label}</dt>
        <dd className="text-ink">{value}</dd>
      </div>
    </div>
  );
}

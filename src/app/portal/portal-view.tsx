"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ChevronRight, Download, FileText, FolderOpen, LogOut, Scale } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { formatDate, MATTER_STATUS_LABEL, useDocumentDownload } from "./_shared";

interface PortalMatter {
  id: string;
  reference: string;
  title: string;
  status: string;
  court?: string;
  updatedAt: string;
  documentCount: number;
  nextKeyDate: { title: string; dueDate: string; status: string } | null;
}

interface PortalDocument {
  id: string;
  fileName: string;
  category: string;
  matterId: string;
  uploadedAt: string;
}

interface PortalData {
  client: { displayName: string };
  summary: {
    totalMatters: number;
    activeMatters: number;
    totalDocuments: number;
    nextKeyDate: { title: string; dueDate: string; matterReference: string } | null;
  };
  matters: PortalMatter[];
  documents: PortalDocument[];
}

export function PortalView() {
  const router = useRouter();
  const { apiFetch } = useApi();
  const { user, isLoading: authLoading, logout } = useAuth();
  const download = useDocumentDownload();

  const query = useQuery<PortalData>({
    queryKey: ["portal-me"],
    queryFn: () => apiFetch("/api/portal/me"),
    enabled: !authLoading && !!user,
    retry: false,
  });

  useEffect(() => {
    if (!authLoading && user && user.role !== "CLIENT") router.replace("/dashboard");
  }, [authLoading, user, router]);

  const data = query.data;
  const matterRef = (id: string) => data?.matters.find((m) => m.id === id)?.reference ?? "";

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/portal" className="flex items-center gap-2.5 rounded-[var(--radius-control)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <span className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-brand text-white">
              <Scale className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block font-serif text-lg">Enluka LexSuite</span>
              <span className="block text-xs text-muted-ink">Client portal</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <LogOut className="size-4" aria-hidden />
            Sign out
          </button>
        </div>
      </header>

      <main id="content" className="mx-auto max-w-5xl space-y-8 px-5 py-8">
        {query.isLoading ? (
          <p className="text-sm text-muted-ink">Loading your matters...</p>
        ) : query.isError ? (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
            <h1 className="font-serif text-xl">We could not load your portal</h1>
            <p className="mt-2 text-sm text-muted-ink">Please sign in again, or contact your solicitor if this continues.</p>
          </div>
        ) : (
          <>
            <section>
              <p className="text-sm text-muted-ink">Welcome back</p>
              <h1 className="font-serif text-2xl sm:text-3xl">{data?.client.displayName}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-ink">
                Follow the progress of your matters and open the documents your legal team has
                shared with you. Select any matter to see its full timeline. Everything here is
                private to you.
              </p>
            </section>

            <section className="grid gap-4 sm:grid-cols-3">
              <StatTile icon={FolderOpen} label="Active matters" value={String(data?.summary.activeMatters ?? 0)} sub={`${data?.summary.totalMatters ?? 0} in total`} />
              <StatTile icon={FileText} label="Shared documents" value={String(data?.summary.totalDocuments ?? 0)} sub="Available to view" />
              <StatTile
                icon={CalendarClock}
                label="Next key date"
                value={data?.summary.nextKeyDate ? formatDate(data.summary.nextKeyDate.dueDate) : "None"}
                sub={data?.summary.nextKeyDate ? data.summary.nextKeyDate.title : "Nothing scheduled"}
              />
            </section>

            <section aria-labelledby="matters-heading">
              <div className="mb-3 flex items-center gap-2">
                <FolderOpen className="size-5 text-brand" aria-hidden />
                <h2 id="matters-heading" className="font-serif text-xl">Your matters</h2>
              </div>
              {data && data.matters.length > 0 ? (
                <ul className="grid gap-3">
                  {data.matters.map((m) => (
                    <li key={m.id}>
                      <Link
                        href={`/portal/matters/${m.id}`}
                        className="group flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-muted-ink">{m.reference}</span>
                            <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-ink">{MATTER_STATUS_LABEL[m.status] ?? m.status}</span>
                          </div>
                          <h3 className="mt-0.5 truncate font-medium text-ink">{m.title}</h3>
                          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-ink">
                            {m.court && <span>{m.court}</span>}
                            <span>{m.documentCount} document{m.documentCount === 1 ? "" : "s"}</span>
                            {m.nextKeyDate && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="size-3.5" aria-hidden />
                                {m.nextKeyDate.title}, {formatDate(m.nextKeyDate.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="size-5 shrink-0 text-muted-ink transition-transform group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">You have no active matters at the moment.</p>
              )}
            </section>

            <section aria-labelledby="documents-heading">
              <div className="mb-3 flex items-center gap-2">
                <FileText className="size-5 text-brand" aria-hidden />
                <h2 id="documents-heading" className="font-serif text-xl">Recently shared documents</h2>
              </div>
              {download.error && <p className="mb-2 text-sm text-rose-700">{download.error}</p>}
              {data && data.documents.length > 0 ? (
                <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead className="border-b border-line text-xs uppercase tracking-wide text-muted-ink">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">Document</th>
                        <th scope="col" className="px-4 py-3 font-medium">Category</th>
                        <th scope="col" className="px-4 py-3 font-medium">Matter</th>
                        <th scope="col" className="px-4 py-3 font-medium">Shared</th>
                        <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Open</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.documents.slice(0, 10).map((d) => (
                        <tr key={d.id} className="border-b border-line last:border-0">
                          <td className="px-4 py-3 text-ink">{d.fileName}</td>
                          <td className="px-4 py-3 text-muted-ink">{String(d.category).replace(/_/g, " ")}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-ink">{matterRef(d.matterId)}</td>
                          <td className="px-4 py-3 text-muted-ink">{formatDate(d.uploadedAt)}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => download.open(d.id)}
                              disabled={download.pendingId === d.id}
                              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-2.5 py-1.5 text-xs text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
                            >
                              <Download className="size-3.5" aria-hidden />
                              {download.pendingId === d.id ? "Opening..." : "Open"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">No documents have been shared with you yet.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function StatTile({ icon: Icon, label, value, sub }: { icon: typeof FolderOpen; label: string; value: string; sub: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-ink">
        <Icon className="size-4 text-brand" aria-hidden />
        {label}
      </div>
      <div className="mt-2 font-serif text-2xl text-ink">{value}</div>
      <div className="mt-0.5 truncate text-xs text-muted-ink">{sub}</div>
    </div>
  );
}

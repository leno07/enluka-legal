"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { FileText, FolderOpen, LogOut, Scale } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";

interface PortalMatter {
  id: string;
  reference: string;
  title: string;
  status: string;
  court?: string;
  updatedAt: string;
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
  matters: PortalMatter[];
  documents: PortalDocument[];
}

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "In progress",
  ON_HOLD: "On hold",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function PortalView() {
  const router = useRouter();
  const { apiFetch } = useApi();
  const { user, isLoading: authLoading, logout } = useAuth();

  const query = useQuery<PortalData>({
    queryKey: ["portal-me"],
    queryFn: () => apiFetch("/api/portal/me"),
    enabled: !authLoading && !!user,
    retry: false,
  });

  // A firm user who reaches this page belongs on the main dashboard.
  useEffect(() => {
    if (!authLoading && user && user.role !== "CLIENT") {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  const data = query.data;
  const matterRef = (id: string) => data?.matters.find((m) => m.id === id)?.reference ?? "";

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-brand text-white">
              <Scale className="size-5" aria-hidden />
            </span>
            <div className="leading-tight">
              <div className="font-serif text-lg">Enluka LexSuite</div>
              <div className="text-xs text-muted-ink">Client portal</div>
            </div>
          </div>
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
            <p className="mt-2 text-sm text-muted-ink">
              Please sign in again, or contact your solicitor if this continues.
            </p>
          </div>
        ) : (
          <>
            <section>
              <p className="text-sm text-muted-ink">Welcome back</p>
              <h1 className="font-serif text-2xl sm:text-3xl">{data?.client.displayName}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-ink">
                Here you can follow the progress of your matters and view the documents your
                legal team has shared with you. Everything shown here is private to you.
              </p>
            </section>

            <section aria-labelledby="matters-heading">
              <div className="mb-3 flex items-center gap-2">
                <FolderOpen className="size-5 text-brand" aria-hidden />
                <h2 id="matters-heading" className="font-serif text-xl">
                  Your matters
                </h2>
              </div>
              {data && data.matters.length > 0 ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {data.matters.map((m) => (
                    <li
                      key={m.id}
                      className="rounded-[var(--radius-card)] border border-line bg-surface p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-muted-ink">{m.reference}</div>
                          <h3 className="mt-0.5 truncate font-medium text-ink">{m.title}</h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-paper px-2.5 py-1 text-xs text-ink">
                          {STATUS_LABEL[m.status] ?? m.status}
                        </span>
                      </div>
                      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-ink">
                        {m.court && (
                          <div>
                            <dt className="inline font-medium text-ink">Court: </dt>
                            <dd className="inline">{m.court}</dd>
                          </div>
                        )}
                        <div>
                          <dt className="inline font-medium text-ink">Updated: </dt>
                          <dd className="inline">{formatDate(m.updatedAt)}</dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">
                  You have no active matters at the moment.
                </p>
              )}
            </section>

            <section aria-labelledby="documents-heading">
              <div className="mb-3 flex items-center gap-2">
                <FileText className="size-5 text-brand" aria-hidden />
                <h2 id="documents-heading" className="font-serif text-xl">
                  Shared documents
                </h2>
              </div>
              {data && data.documents.length > 0 ? (
                <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
                  <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead className="border-b border-line text-xs uppercase tracking-wide text-muted-ink">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-medium">Document</th>
                        <th scope="col" className="px-4 py-3 font-medium">Category</th>
                        <th scope="col" className="px-4 py-3 font-medium">Matter</th>
                        <th scope="col" className="px-4 py-3 font-medium">Shared</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.documents.map((d) => (
                        <tr key={d.id} className="border-b border-line last:border-0">
                          <td className="px-4 py-3 text-ink">{d.fileName}</td>
                          <td className="px-4 py-3 text-muted-ink">{d.category}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-ink">{matterRef(d.matterId)}</td>
                          <td className="px-4 py-3 text-muted-ink">{formatDate(d.uploadedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-ink">
                  No documents have been shared with you yet.
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

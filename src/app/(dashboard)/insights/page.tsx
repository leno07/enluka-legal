"use client";

import { useQuery } from "@tanstack/react-query";
import { LineChart } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Matter { id: string; status: string }
interface WorkItem { id: string; priority: string; requiresAction: boolean }

const STATUS_TONE: Record<string, string> = { ACTIVE: "bg-emerald-500", ON_HOLD: "bg-amber-500", CLOSED: "bg-slate-400", ARCHIVED: "bg-slate-300" };

export default function InsightsPage() {
  const enabled = useFeatureFlag("new_app_shell");
  const { apiFetch } = useApi();
  const matters = useQuery<{ data: Matter[] }>({ queryKey: ["insights-matters"], queryFn: () => apiFetch("/api/matters"), enabled });
  const work = useQuery<{ items: WorkItem[] }>({ queryKey: ["insights-work"], queryFn: () => apiFetch("/api/work"), enabled });

  if (!enabled) return <div className="p-[var(--space-page)]"><EmptyState icon={LineChart} title="Not enabled" /></div>;
  if (matters.isLoading || work.isLoading) return <PageLoading label="Loading insights" />;

  const ms = matters.data?.data ?? [];
  const wi = work.data?.items ?? [];
  const byStatus = ms.reduce<Record<string, number>>((a, m) => ((a[m.status] = (a[m.status] ?? 0) + 1), a), {});
  const maxStatus = Math.max(1, ...Object.values(byStatus));
  const byPriority = wi.reduce<Record<string, number>>((a, w) => ((a[w.priority] = (a[w.priority] ?? 0) + 1), a), {});
  const openActions = wi.filter((w) => w.requiresAction).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Insights" title="Practice analytics" description="Live reporting across matters, workload and deadlines." />
      <InlineAlert variant="info" title="Preview">
        Figures update live from your matters and work queue. Configurable dashboards, exports
        and trend reporting arrive in a later release.
      </InlineAlert>

      {matters.isError ? (
        <InlineAlert variant="danger" title="Unable to load insights">Please try again shortly.</InlineAlert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="Total matters" value={String(ms.length)} />
            <Stat label="Active" value={String(byStatus.ACTIVE ?? 0)} tone="text-emerald-700" />
            <Stat label="Open actions" value={String(openActions)} tone={openActions ? "text-amber-700" : "text-ink"} />
            <Stat label="High priority" value={String(byPriority.high ?? 0)} tone={(byPriority.high ?? 0) ? "text-rose-700" : "text-ink"} />
          </div>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-4 font-medium text-ink">Matters by status</h2>
            <div className="space-y-3">
              {Object.entries(byStatus).sort((a, b) => b[1] - a[1]).map(([status, n]) => (
                <div key={status} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-muted-ink">{status.replace("_", " ")}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-paper">
                    <div className={`h-full ${STATUS_TONE[status] ?? "bg-brand"}`} style={{ width: `${(n / maxStatus) * 100}%` }} aria-hidden />
                  </div>
                  <span className="w-8 shrink-0 text-right text-ink">{n}</span>
                </div>
              ))}
              {ms.length === 0 && <p className="text-sm text-muted-ink">No matters yet.</p>}
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-4 font-medium text-ink">Workload by priority</h2>
            <div className="grid grid-cols-3 gap-4">
              {(["high", "medium", "low"] as const).map((p) => (
                <div key={p} className="rounded-[var(--radius-control)] border border-line p-4 text-center">
                  <div className={`font-serif text-3xl ${p === "high" ? "text-rose-700" : p === "medium" ? "text-amber-700" : "text-emerald-700"}`}>{byPriority[p] ?? 0}</div>
                  <div className="mt-1 text-xs uppercase tracking-wide text-muted-ink">{p}</div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone = "text-ink" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <div className="text-xs uppercase tracking-wide text-muted-ink">{label}</div>
      <div className={`mt-1 font-serif text-2xl ${tone}`}>{value}</div>
    </div>
  );
}

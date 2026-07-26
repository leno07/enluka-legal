"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LineChart } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Matter { id: string; status: string; priority?: string; court?: string | null }
interface WorkItem { id: string; priority: string; requiresAction: boolean; status?: string }

const STATUS_TONE: Record<string, string> = { ACTIVE: "#0e6e66", ON_HOLD: "#b98a2f", CLOSED: "#7c6f64", ARCHIVED: "#b9ada2" };
const PRIORITY_TONE: Record<string, string> = { high: "#b3261e", medium: "#b98a2f", low: "#0e6e66" };
const STATUS_LABEL: Record<string, string> = { ACTIVE: "Active", ON_HOLD: "On hold", CLOSED: "Closed", ARCHIVED: "Archived" };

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
  const activeCount = byStatus.ACTIVE ?? 0;

  const byCourt = ms.reduce<Record<string, number>>((a, m) => {
    const c = (m.court ?? "").trim();
    if (c) a[c] = (a[c] ?? 0) + 1;
    return a;
  }, {});
  const maxCourt = Math.max(1, ...Object.values(byCourt));

  const statusSegments = Object.entries(byStatus)
    .sort((a, b) => b[1] - a[1])
    .map(([status, value]) => ({ key: status, label: STATUS_LABEL[status] ?? status.replace("_", " "), value, color: STATUS_TONE[status] ?? "#0e6e66", href: `/matters?status=${status}` }));
  const prioritySegments = (["high", "medium", "low"] as const)
    .map((p) => ({ key: p, label: p[0].toUpperCase() + p.slice(1), value: byPriority[p] ?? 0, color: PRIORITY_TONE[p], href: `/work?priority=${p}` }))
    .filter((s) => s.value > 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Insights" title="Practice analytics" description="Live reporting across matters, workload and deadlines. Select any figure to open the underlying records." />
      <InlineAlert variant="info" title="Live and interactive">
        Every tile and chart below updates from your matters and work queue. Select a tile or a
        legend entry to drill through to the records it reports on.
      </InlineAlert>

      {matters.isError ? (
        <InlineAlert variant="danger" title="Unable to load insights">Please try again shortly.</InlineAlert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatTile label="Total matters" value={ms.length} href="/matters" />
            <StatTile label="Active" value={activeCount} tone="text-brand" href="/matters?status=ACTIVE" />
            <StatTile label="On hold" value={byStatus.ON_HOLD ?? 0} tone="text-brass" href="/matters?status=ON_HOLD" />
            <StatTile label="Open actions" value={openActions} tone={openActions ? "text-brass" : "text-ink"} href="/work" />
            <StatTile label="High priority" value={byPriority.high ?? 0} tone={(byPriority.high ?? 0) ? "text-rose-700" : "text-ink"} href="/work?priority=high" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <DonutCard title="Matters by status" total={ms.length} segments={statusSegments} emptyLabel="No matters yet." />
            <DonutCard title="Workload by priority" total={prioritySegments.reduce((n, s) => n + s.value, 0)} segments={prioritySegments} emptyLabel="No open work items." />
          </div>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-4 font-medium text-ink">Matters by status</h2>
            <div className="space-y-3">
              {statusSegments.map((s) => (
                <BarRow key={s.key} label={s.label} value={s.value} max={maxStatus} color={s.color} href={s.href} />
              ))}
              {ms.length === 0 && <p className="text-sm text-muted-ink">No matters yet.</p>}
            </div>
          </section>

          {Object.keys(byCourt).length > 0 && (
            <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <h2 className="mb-4 font-medium text-ink">Matters by court</h2>
              <div className="space-y-3">
                {Object.entries(byCourt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([court, n]) => (
                  <BarRow key={court} label={court} value={n} max={maxCourt} color="#0e6e66" href="/matters" />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function StatTile({ label, value, tone = "text-ink", href }: { label: string; value: number; tone?: string; href: string }) {
  return (
    <Link
      href={href}
      className="group block rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <div className="text-xs uppercase tracking-wide text-muted-ink">{label}</div>
      <div className={`mt-1 font-serif text-2xl ${tone}`}>{value}</div>
      <div className="mt-1 text-xs text-muted-ink opacity-0 transition-opacity group-hover:opacity-100">View records</div>
    </Link>
  );
}

function BarRow({ label, value, max, color, href }: { label: string; value: number; max: number; color: string; href: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-[var(--radius-control)] px-1 py-1 text-sm transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <span className="w-28 shrink-0 truncate text-muted-ink">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-paper">
        <div className="h-full" style={{ width: `${(value / max) * 100}%`, backgroundColor: color }} aria-hidden />
      </div>
      <span className="w-8 shrink-0 text-right text-ink">{value}</span>
    </Link>
  );
}

interface Segment { key: string; label: string; value: number; color: string; href: string }

function DonutCard({ title, total, segments, emptyLabel }: { title: string; total: number; segments: Segment[]; emptyLabel: string }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const safeTotal = Math.max(1, total);

  // Precompute each arc's length and start offset (no mutation during render).
  const arcs = segments.map((s, i) => {
    const len = (s.value / safeTotal) * c;
    const start = segments.slice(0, i).reduce((sum, p) => sum + (p.value / safeTotal) * c, 0);
    return { seg: s, len, start };
  });

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <h2 className="mb-4 font-medium text-ink">{title}</h2>
      {total === 0 ? (
        <p className="text-sm text-muted-ink">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <svg viewBox="0 0 140 140" className="size-36 shrink-0" role="img" aria-label={`${title}: ${total} in total`}>
            <circle cx="70" cy="70" r={r} fill="none" stroke="var(--color-paper, #f7f4ec)" strokeWidth="16" />
            {arcs.map(({ seg, len, start }) => (
              <circle
                key={seg.key}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-start}
                transform="rotate(-90 70 70)"
              />
            ))}
            <text x="70" y="66" textAnchor="middle" className="fill-ink font-serif" style={{ fontSize: "22px" }}>{total}</text>
            <text x="70" y="84" textAnchor="middle" className="fill-[var(--color-muted-ink,#7c6f64)]" style={{ fontSize: "9px", letterSpacing: "0.08em" }}>TOTAL</text>
          </svg>
          <ul className="w-full space-y-1.5">
            {segments.map((s) => (
              <li key={s.key}>
                <Link
                  href={s.href}
                  className="flex items-center gap-2.5 rounded-[var(--radius-control)] px-2 py-1.5 text-sm transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden />
                  <span className="flex-1 text-ink">{s.label}</span>
                  <span className="text-muted-ink">{s.value}</span>
                  <span className="w-11 text-right text-xs text-muted-ink">{Math.round((s.value / safeTotal) * 100)}%</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

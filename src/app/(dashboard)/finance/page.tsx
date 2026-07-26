"use client";

import { useQuery } from "@tanstack/react-query";
import { Landmark } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { StatusBadge } from "@/components/lexsuite/status-badge";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Matter { id: string; reference: string; title: string; clientName: string; status: string }

/** Deterministic, stable illustrative figures derived from the matter id. */
function wipFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return 2500 + (h % 380) * 100; // £2,500 – £40,500
}
const gbp = (n: number) => `£${n.toLocaleString("en-GB")}`;

export default function FinancePage() {
  const enabled = useFeatureFlag("new_app_shell");
  const { apiFetch } = useApi();
  const { data, isLoading, isError } = useQuery<{ data: Matter[] }>({
    queryKey: ["finance-matters"],
    queryFn: () => apiFetch("/api/matters"),
    enabled,
  });

  if (!enabled) return <div className="p-[var(--space-page)]"><EmptyState icon={Landmark} title="Not enabled" /></div>;
  if (isLoading) return <PageLoading label="Loading finance" />;

  const matters = (data?.data ?? []).filter((m) => m.status === "ACTIVE");
  const rows = matters.map((m) => ({ ...m, wip: wipFor(m.id), billed: Math.round(wipFor(m.id) * 0.35) }));
  const totalWip = rows.reduce((s, r) => s + r.wip, 0);
  const totalBilled = rows.reduce((s, r) => s + r.billed, 0);
  const unbilled = totalWip - totalBilled;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Time & Money" title="Financial position" description="Work in progress, billing and recoverability across active matters." />
      <InlineAlert variant="info" title="Preview">
        Illustrative WIP/billing figures for demonstration. Full time recording, billing
        and SRA-compliant client-account ledgers require specialist configuration and review.
      </InlineAlert>

      {isError ? (
        <InlineAlert variant="danger" title="Unable to load matters">Please try again shortly.</InlineAlert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Total WIP", value: gbp(totalWip), tone: "text-ink" },
              { label: "Unbilled", value: gbp(unbilled), tone: "text-amber-700" },
              { label: "Billed (period)", value: gbp(totalBilled), tone: "text-emerald-700" },
            ].map((c) => (
              <div key={c.label} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <div className="text-xs uppercase tracking-wide text-muted-ink">{c.label}</div>
                <div className={`mt-1 font-serif text-2xl ${c.tone}`}>{c.value}</div>
              </div>
            ))}
          </div>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <h2 className="mb-3 font-medium text-ink">WIP by matter</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-muted-ink">
                    <th className="py-2 pr-4 font-normal">Matter</th>
                    <th className="py-2 pr-4 font-normal">Client</th>
                    <th className="py-2 pr-4 font-normal text-right">WIP</th>
                    <th className="py-2 pr-4 font-normal text-right">Billed</th>
                    <th className="py-2 font-normal text-right">Recovery</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const rec = Math.round((r.billed / r.wip) * 100);
                    return (
                      <tr key={r.id} className="border-t border-line">
                        <td className="py-2 pr-4"><div className="font-medium text-ink">{r.reference}</div><div className="text-xs text-muted-ink">{r.title}</div></td>
                        <td className="py-2 pr-4 text-ink">{r.clientName}</td>
                        <td className="py-2 pr-4 text-right text-ink">{gbp(r.wip)}</td>
                        <td className="py-2 pr-4 text-right text-ink">{gbp(r.billed)}</td>
                        <td className="py-2 text-right"><StatusBadge tone={rec >= 40 ? "success" : rec >= 25 ? "warning" : "danger"}>{rec}%</StatusBadge></td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted-ink">No active matters.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

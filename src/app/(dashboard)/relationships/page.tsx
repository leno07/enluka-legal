"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { HeartHandshake, Building2, User } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { StatusBadge } from "@/components/lexsuite/status-badge";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface Client { id: string; type: string; displayName: string; activeMatters: number; requiringAttention: number; lastActivity?: string; archived: boolean }

export default function RelationshipsPage() {
  const enabled = useFeatureFlag("new_app_shell");
  const { apiFetch } = useApi();
  const { data, isLoading, isError } = useQuery<{ items: Client[] }>({
    queryKey: ["relationships-clients"],
    queryFn: () => apiFetch("/api/clients"),
    enabled,
  });

  if (!enabled) return <div className="p-[var(--space-page)]"><EmptyState icon={HeartHandshake} title="Not enabled" /></div>;
  if (isLoading) return <PageLoading label="Loading relationships" />;

  const clients = (data?.items ?? []).filter((c) => !c.archived);
  const health = (c: Client) => (c.requiringAttention > 0 ? { tone: "warning" as const, label: "Needs attention" } : c.activeMatters > 0 ? { tone: "success" as const, label: "Healthy" } : { tone: "neutral" as const, label: "Dormant" });
  const needAttention = clients.filter((c) => c.requiringAttention > 0).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Relationships" title="Client care" description="A relationship view across your firm's clients — engagement, attention and activity." />
      <InlineAlert variant="info" title="Preview">
        Relationship health is derived from live matter activity. Loyalty programmes, campaigns
        and communication history arrive in a later release.
      </InlineAlert>

      {isError ? (
        <InlineAlert variant="danger" title="Unable to load clients">Please try again shortly.</InlineAlert>
      ) : clients.length === 0 ? (
        <EmptyState icon={HeartHandshake} title="No clients yet" description="Create a client to see relationship insights." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Clients" value={String(clients.length)} />
            <Stat label="Active engagements" value={String(clients.filter((c) => c.activeMatters > 0).length)} />
            <Stat label="Needing attention" value={String(needAttention)} tone={needAttention ? "text-amber-700" : "text-ink"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clients.map((c) => {
              const h = health(c);
              const Icon = c.type === "organisation" ? Building2 : User;
              return (
                <Link key={c.id} href={`/clients/${c.id}`} className="rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="size-4 shrink-0 text-brand" aria-hidden />
                      <span className="truncate font-medium text-ink">{c.displayName}</span>
                    </div>
                    <StatusBadge tone={h.tone}>{h.label}</StatusBadge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-xs text-muted-ink">Active matters</dt><dd className="text-ink">{c.activeMatters}</dd></div>
                    <div><dt className="text-xs text-muted-ink">Last activity</dt><dd className="text-ink">{c.lastActivity ? new Date(c.lastActivity).toLocaleDateString("en-GB") : "—"}</dd></div>
                  </dl>
                </Link>
              );
            })}
          </div>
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

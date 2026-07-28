"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, ScrollText, AlertTriangle } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { PageHeading } from "@/components/lexsuite/page-heading";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";

interface GovernanceView {
  killSwitchEngaged: boolean;
  providerAvailable: boolean;
  providerMode: "fake" | "live";
  featureStates: { key: string; enabled: boolean }[];
  approvedModels: { modelKey: string; displayName: string; provider: string }[];
  prompts: { key: string; version: number; task: string; description: string; executable: boolean }[];
  usage: { totalRuns: number; totalInputTokens: number; totalOutputTokens: number };
  index: { chunks: number; documentVersions: number };
  retention: { retainedArtifacts: number; retainedChunks: number; oldestArtifactAt: string | null };
  reviewStates: { state: string; count: number }[];
  runStatuses: { status: string; count: number }[];
  recentIncidents: { type: string; severity: string; detail: string; createdAt: string }[];
}

export default function AiGovernancePage() {
  const enabled = useFeatureFlag("private_matter_ai");
  const { apiFetch } = useApi();
  const q = useQuery<GovernanceView>({
    queryKey: ["ai-governance"],
    queryFn: () => apiFetch("/api/ai/governance"),
    enabled,
  });

  if (!enabled) {
    return (
      <div className="p-[var(--space-page)]">
        <EmptyState icon={ScrollText} title="AI Governance Centre is not enabled" />
      </div>
    );
  }
  if (q.isLoading) return <PageLoading label="Loading AI governance" />;
  if (q.isError) {
    return (
      <div className="p-[var(--space-page)]">
        <InlineAlert variant="danger" title="Unable to load AI governance">You may not have permission to view this.</InlineAlert>
      </div>
    );
  }
  const g = q.data!;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading eyebrow="Enluka AI" title="AI Governance Centre" description="Read-only oversight of Private Matter AI posture, usage and incidents." />

      {g.killSwitchEngaged && (
        <InlineAlert variant="danger" title="Kill switch engaged">All AI execution is currently disabled firm-wide.</InlineAlert>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Total runs" value={String(g.usage.totalRuns)} />
        <Stat label="Output tokens" value={g.usage.totalOutputTokens.toLocaleString("en-GB")} />
        <Stat label="Indexed chunks" value={g.index.chunks.toLocaleString("en-GB")} />
        <Stat label="Indexed documents" value={String(g.index.documentVersions)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Capability flags">
          <ul className="space-y-1.5 text-sm">
            {g.featureStates.map((f) => (
              <li key={f.key} className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-ink">{f.key}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${f.enabled ? "bg-brand/10 text-brand" : "bg-paper text-muted-ink"}`}>
                  {f.enabled ? "on" : "off"}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Approved models">
          <ul className="space-y-1.5 text-sm">
            {g.approvedModels.map((m) => (
              <li key={m.modelKey} className="flex items-center justify-between">
                <span className="text-ink">{m.displayName}</span>
                <span className="font-mono text-xs text-muted-ink">{m.modelKey} · {m.provider}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-ink">
            <ShieldCheck className="size-3.5" aria-hidden />
            Provider {g.providerAvailable ? "configured" : "not configured"} · mode{" "}
            <span className={`font-medium ${g.providerMode === "live" ? "text-brand" : "text-muted-ink"}`}>
              {g.providerMode === "live" ? "live" : "fake (safe preview)"}
            </span>
          </p>
        </Card>

        <Card title="Prompt registry">
          <ul className="space-y-2 text-sm">
            {g.prompts.map((p) => (
              <li key={`${p.key}-${p.version}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-ink">{p.key} v{p.version}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] ${p.executable ? "bg-brand/10 text-brand" : "bg-paper text-muted-ink"}`}>
                    {p.executable ? "executable" : "registered"}
                  </span>
                </div>
                <p className="text-xs text-muted-ink">{p.description}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Review & run state">
          <h4 className="text-xs uppercase tracking-wide text-muted-ink">Artifacts by review state</h4>
          <ul className="mb-3 mt-1 space-y-1 text-sm">
            {g.reviewStates.length ? g.reviewStates.map((r) => (
              <li key={r.state} className="flex justify-between"><span className="text-ink">{r.state.replace(/_/g, " ").toLowerCase()}</span><span className="text-muted-ink">{r.count}</span></li>
            )) : <li className="text-xs text-muted-ink">No artifacts yet.</li>}
          </ul>
          <h4 className="text-xs uppercase tracking-wide text-muted-ink">Runs by status</h4>
          <ul className="mt-1 space-y-1 text-sm">
            {g.runStatuses.length ? g.runStatuses.map((r) => (
              <li key={r.status} className="flex justify-between"><span className="text-ink">{r.status.toLowerCase()}</span><span className="text-muted-ink">{r.count}</span></li>
            )) : <li className="text-xs text-muted-ink">No runs yet.</li>}
          </ul>
        </Card>
      </div>

      <Card title="Data retention">
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-ink">Retained artifacts</div>
            <div className="mt-1 font-serif text-xl text-ink">{g.retention.retainedArtifacts.toLocaleString("en-GB")}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-ink">Indexed chunks</div>
            <div className="mt-1 font-serif text-xl text-ink">{g.retention.retainedChunks.toLocaleString("en-GB")}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-ink">Oldest artifact</div>
            <div className="mt-1 text-ink">{g.retention.oldestArtifactAt ? new Date(g.retention.oldestArtifactAt).toLocaleDateString("en-GB") : "None"}</div>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-ink">Artifact content is purged automatically once its per-task retention elapses; non-content telemetry is kept for these metrics.</p>
      </Card>

      <Card title="Recent incidents">
        {g.recentIncidents.length ? (
          <ul className="space-y-2 text-sm">
            {g.recentIncidents.map((i, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${i.severity === "HIGH" ? "text-rose-700" : "text-brass"}`} aria-hidden />
                <div>
                  <div className="text-ink">{i.type.replace(/_/g, " ").toLowerCase()} <span className="text-xs text-muted-ink">({i.severity.toLowerCase()})</span></div>
                  <div className="text-xs text-muted-ink">{i.detail} · {new Date(i.createdAt).toLocaleString("en-GB")}</div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-ink">No incidents recorded.</p>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <div className="text-xs uppercase tracking-wide text-muted-ink">{label}</div>
      <div className="mt-1 font-serif text-2xl text-ink">{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <h2 className="mb-3 font-serif text-lg">{title}</h2>
      {children}
    </section>
  );
}

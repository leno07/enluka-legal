import { ProviderStatusBadge, SourceLabelBadge } from "./research-status";

/**
 * Provider access list (Milestone 3Q-R2A, s.10). Shows each provider's access
 * status, source label, entitlements and capabilities without exposing any
 * credential. A feature flag never creates an entitlement.
 */
export interface ProviderAccessRowData {
  providerKey: string;
  providerDisplayName: string;
  status: string;
  sourceLabel: string;
  firmEntitled: boolean;
  userEntitled: boolean;
  capabilities: { search: boolean; fullText: boolean; aiAnalysis: boolean; deepLink: boolean; citator: boolean; currentAwareness: boolean };
  blocker: string | null;
}

function cap(label: string, on: boolean) {
  return (
    <span className={on ? "text-ink" : "text-muted-ink line-through"}>{label}</span>
  );
}

export function ProviderAccessList({ providers }: { providers: readonly ProviderAccessRowData[] }) {
  return (
    <ul className="space-y-3">
      {providers.map((p) => (
        <li key={p.providerKey} className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base text-ink">{p.providerDisplayName}</h3>
            <div className="flex items-center gap-2">
              <SourceLabelBadge label={p.sourceLabel} />
              <ProviderStatusBadge status={p.status} />
            </div>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-ink sm:grid-cols-3">
            <div className="flex justify-between gap-2"><dt>Firm entitlement</dt><dd className="text-ink">{p.firmEntitled ? "Held" : "None"}</dd></div>
            <div className="flex justify-between gap-2"><dt>User entitlement</dt><dd className="text-ink">{p.userEntitled ? "Held" : "None"}</dd></div>
          </dl>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {cap("Search", p.capabilities.search)}
            {cap("Full text", p.capabilities.fullText)}
            {cap("AI analysis", p.capabilities.aiAnalysis)}
            {cap("Deep link", p.capabilities.deepLink)}
            {cap("Citator", p.capabilities.citator)}
            {cap("Current awareness", p.capabilities.currentAwareness)}
          </div>
          {p.blocker ? <p className="mt-2 text-xs text-muted-ink">{p.blocker}</p> : null}
        </li>
      ))}
    </ul>
  );
}

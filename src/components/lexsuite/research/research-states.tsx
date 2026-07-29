import { Lock, Ban, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";

/**
 * Shared research page states (Milestone 3Q-R2A, s.13). Every research page uses
 * these so feature-disabled, permission-denied, error and outage states are
 * consistent, explicit and accessible — never a blank screen.
 */

export function FeatureDisabledState() {
  return (
    <EmptyState
      icon={Ban}
      title="Legal research is not enabled"
      description="The legal research workspace is turned off for your firm. Contact your administrator if you need access."
    />
  );
}

export function PermissionDeniedState() {
  return (
    <EmptyState
      icon={Lock}
      title="You do not have access to legal research"
      description="Legal research is available to authorised legal professionals. Platform administration alone does not grant access."
    />
  );
}

export function LoadErrorState({ message }: { message?: string }) {
  return (
    <InlineAlert variant="danger" title="Could not load this page.">
      {message ?? "Something went wrong. Please try again."}
    </InlineAlert>
  );
}

export function ProviderOutageNotice({ unavailable }: { unavailable: readonly { providerDisplayName: string; reason: string | null }[] }) {
  if (unavailable.length === 0) return null;
  return (
    <InlineAlert variant="warning" title="Some providers are unavailable.">
      <ul className="mt-1 list-disc pl-5">
        {unavailable.map((p, i) => (
          <li key={i}>
            <span className="font-medium">{p.providerDisplayName}</span>
            {p.reason ? `: ${p.reason}` : ""}
          </li>
        ))}
      </ul>
    </InlineAlert>
  );
}

export function NotExhaustiveNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-xs text-muted-ink" role="note">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

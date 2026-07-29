import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AiHumanReviewBanner } from "./ai-human-review-banner";
import { AiAssumptionList } from "./ai-assumption-list";
import { AiOmissionList } from "./ai-omission-list";
import { AiEvidenceDrawer } from "./ai-evidence-drawer";
import type { AiResultMeta } from "./ai-result-meta";
import type { AiSource } from "./ai-source-card";

/**
 * A single reviewable AI result (Milestone 3M, s.7, s.11, s.16). Always leads with
 * the governance banner, then the draft body, its assumptions and omissions, and
 * access to the evidence. The human decisions (Edit, Approve, Reject, Escalate,
 * Request more information) are presented as explicit controls; each is wired by
 * the parent to a server-authorised action. Approve is disabled unless the parent
 * confirms the reviewer is entitled and any high-risk requirements are met.
 */
export type AiReviewCardActions = {
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onEscalate?: () => void;
  onRequestInfo?: () => void;
  /** Parent-computed: whether Approve may be offered at all (server still checks). */
  canApprove?: boolean;
  /** Explanation shown when Approve is not available. */
  approveBlockedReason?: string;
};

export function AiReviewCard({
  meta,
  body,
  assumptions = [],
  omissions = [],
  sources = [],
  actions,
  className,
}: {
  meta: AiResultMeta;
  body: string;
  assumptions?: readonly string[];
  omissions?: readonly string[];
  sources?: readonly AiSource[];
  actions?: AiReviewCardActions;
  className?: string;
}) {
  const canApprove = actions?.canApprove ?? true;
  return (
    <article className={cn("space-y-4 rounded-[var(--radius-control)] border border-line bg-white p-4", className)}>
      <AiHumanReviewBanner meta={meta} />

      <div className="whitespace-pre-wrap text-sm text-foreground">{body}</div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AiAssumptionList assumptions={assumptions} />
        <AiOmissionList omissions={omissions} />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <AiEvidenceDrawer sources={sources} />
        {actions?.onEdit ? (
          <Button type="button" variant="outline" size="sm" onClick={actions.onEdit}>
            Edit
          </Button>
        ) : null}
        {actions?.onRequestInfo ? (
          <Button type="button" variant="outline" size="sm" onClick={actions.onRequestInfo}>
            Request more information
          </Button>
        ) : null}
        {actions?.onEscalate ? (
          <Button type="button" variant="outline" size="sm" onClick={actions.onEscalate}>
            Escalate
          </Button>
        ) : null}
        {actions?.onReject ? (
          <Button type="button" variant="outline" size="sm" onClick={actions.onReject}>
            Reject
          </Button>
        ) : null}
        {actions?.onApprove ? (
          <Button type="button" size="sm" onClick={actions.onApprove} disabled={!canApprove}>
            Approve
          </Button>
        ) : null}
      </div>

      {actions?.onApprove && !canApprove && actions.approveBlockedReason ? (
        <p className="text-xs text-muted-foreground" role="note">
          {actions.approveBlockedReason}
        </p>
      ) : null}
    </article>
  );
}

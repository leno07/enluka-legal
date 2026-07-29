import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  type AiResultMeta,
  RISK_LABELS,
  REVIEW_STATE_LABELS,
  EXECUTION_STATE_LABELS,
  HUMAN_VERIFICATION_WARNING,
  riskBadgeVariant,
} from "./ai-result-meta";

/**
 * The mandatory governance banner shown on every AI result (Milestone 3M, s.7).
 *
 * Renders all required provenance as TEXT (never colour alone): the AI-generated
 * label, task, risk, review state, provider/model display name, prompt version,
 * generated time, evidence availability, required reviewer, execution state and
 * the human-verification warning. It is a semantic region so assistive technology
 * announces it. It exposes no prompts, secrets or model parameters.
 */
export function AiHumanReviewBanner({
  meta,
  className,
}: {
  meta: AiResultMeta;
  className?: string;
}) {
  const generated = new Date(meta.generatedAt);
  const generatedLabel = Number.isNaN(generated.getTime())
    ? meta.generatedAt
    : generated.toLocaleString();

  return (
    <section
      aria-label="AI governance information"
      className={cn(
        "rounded-[var(--radius-control)] border border-line bg-paper/60 p-3 text-sm",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="uppercase tracking-wide">
          AI-generated
        </Badge>
        <Badge variant="outline">{meta.taskLabel}</Badge>
        <Badge variant={riskBadgeVariant(meta.risk)}>{RISK_LABELS[meta.risk]}</Badge>
        <Badge variant="outline">{REVIEW_STATE_LABELS[meta.reviewState]}</Badge>
        <Badge variant="outline">{EXECUTION_STATE_LABELS[meta.executionState]}</Badge>
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
        <div className="flex justify-between gap-2">
          <dt>Model</dt>
          <dd className="text-right text-foreground">{meta.providerDisplayName}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Prompt version</dt>
          <dd className="text-right text-foreground">v{meta.promptVersion}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Generated</dt>
          <dd className="text-right text-foreground">{generatedLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Evidence</dt>
          <dd className="text-right text-foreground">
            {meta.evidenceAvailable ? "Sources available" : "No supporting evidence"}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Required reviewer</dt>
          <dd className="text-right text-foreground">{meta.requiredReviewer}</dd>
        </div>
      </dl>

      <p className="mt-3 text-xs font-medium text-ink" role="note">
        {HUMAN_VERIFICATION_WARNING}
      </p>
    </section>
  );
}

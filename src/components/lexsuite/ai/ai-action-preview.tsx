import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { type AiRiskLevel, RISK_LABELS, riskBadgeVariant } from "./ai-result-meta";

/**
 * The pre-approval preview a reviewer sees BEFORE a proposal proceeds (Milestone
 * 3M, s.11). It makes the consequences of approval explicit so no material effect
 * is a surprise: records affected, external effect, reversibility, required
 * permission and the audit consequence. Presentational only; approving is a
 * separate, human-triggered, server-authorised step.
 */
export type AiActionPreviewData = Readonly<{
  summary: string;
  recordsAffected: readonly string[];
  risk: AiRiskLevel;
  requiredPermission: string;
  externalEffect: string;
  reversible: boolean;
  auditConsequence: string;
}>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-line py-2 last:border-b-0 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground sm:text-right">{children}</dd>
    </div>
  );
}

export function AiActionPreview({
  data,
  className,
}: {
  data: AiActionPreviewData;
  className?: string;
}) {
  return (
    <section
      aria-label="Action preview"
      className={cn("rounded-[var(--radius-control)] border border-line bg-white p-4", className)}
    >
      <p className="text-sm text-ink">{data.summary}</p>
      <dl className="mt-3">
        <Row label="Records affected">
          {data.recordsAffected.length === 0 ? "None" : data.recordsAffected.join(", ")}
        </Row>
        <Row label="Risk">
          <Badge variant={riskBadgeVariant(data.risk)}>{RISK_LABELS[data.risk]}</Badge>
        </Row>
        <Row label="Required permission">{data.requiredPermission}</Row>
        <Row label="External effect">{data.externalEffect}</Row>
        <Row label="Reversibility">{data.reversible ? "Reversible" : "Not easily reversible"}</Row>
        <Row label="Audit">{data.auditConsequence}</Row>
      </dl>
    </section>
  );
}

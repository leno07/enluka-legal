import { TriangleAlert } from "lucide-react";
import { StatusBadge, type StatusTone } from "./status-badge";

/**
 * Matter Pulse (Milestone 2A, Part G).
 *
 * A compact, persistent read-only signal rail for a matter. Status is expressed
 * as TEXT (plus a badge marker), never colour alone. Financial WIP is shown only
 * when the caller passes `canViewFinancials`. No AI / sentiment inference is done
 * here — values are supplied by the caller (stored values or clearly-labelled
 * demonstration data).
 */
export type MatterPulseProps = {
  urgency: "low" | "medium" | "high";
  nextDeadline?: string;
  openTasks: number;
  clientSentiment: "positive" | "neutral" | "attention";
  wipPounds: number;
  riskFlags: string[];
  /** Permission gate for the unbilled WIP figure. Defaults to hidden. */
  canViewFinancials?: boolean;
  /** Unresolved approvals, where available. */
  unresolvedApprovals?: number;
  className?: string;
};

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

const urgency: Record<MatterPulseProps["urgency"], { label: string; tone: StatusTone }> = {
  low: { label: "Low urgency", tone: "success" },
  medium: { label: "Medium urgency", tone: "warning" },
  high: { label: "High urgency", tone: "danger" },
};

const sentiment: Record<MatterPulseProps["clientSentiment"], { label: string; tone: StatusTone }> = {
  positive: { label: "Positive", tone: "success" },
  neutral: { label: "Neutral", tone: "neutral" },
  attention: { label: "Needs attention", tone: "warning" },
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-ink">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

export function MatterPulse(props: MatterPulseProps) {
  const u = urgency[props.urgency];
  const s = sentiment[props.clientSentiment];
  return (
    <aside
      aria-label="Matter Pulse"
      className={
        "rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-soft)] " +
        (props.className ?? "")
      }
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl text-ink">Matter Pulse</h2>
        <StatusBadge tone={u.tone}>{u.label}</StatusBadge>
      </div>

      <dl className="grid grid-cols-2 gap-4">
        <Field label="Next deadline">
          {props.nextDeadline ?? (
            <span className="text-muted-ink">None confirmed</span>
          )}
        </Field>
        <Field label="Open tasks">{props.openTasks}</Field>
        <Field label="Client signal">
          <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
        </Field>
        <Field label="Unbilled WIP">
          {props.canViewFinancials ? (
            gbp.format(props.wipPounds)
          ) : (
            <span className="text-muted-ink">Restricted</span>
          )}
        </Field>
        {typeof props.unresolvedApprovals === "number" ? (
          <Field label="Approvals pending">{props.unresolvedApprovals}</Field>
        ) : null}
      </dl>

      {props.riskFlags.length > 0 ? (
        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-ink">
            <TriangleAlert className="size-3.5 text-warning" aria-hidden />
            Attention
          </div>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            {props.riskFlags.map((flag) => (
              <li key={flag} className="flex gap-2">
                <span aria-hidden className="text-muted-ink">
                  &bull;
                </span>
                {flag}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}

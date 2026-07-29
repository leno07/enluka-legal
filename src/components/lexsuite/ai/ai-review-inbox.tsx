import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { type AiRiskLevel, RISK_LABELS, riskBadgeVariant } from "./ai-result-meta";

/**
 * The AI Review Centre inbox (Milestone 3M, s.16). A list of governed outputs
 * awaiting a human decision, each linking to its full review. Presentational: the
 * parent supplies an already firm-scoped, permission-filtered list. Empty and
 * count states are explicit. High-risk items are labelled, never colour-only.
 */
export type AiReviewInboxItem = Readonly<{
  artifactId: string;
  taskLabel: string;
  risk: AiRiskLevel;
  matterReference: string | null;
  ageLabel: string;
  href: string;
}>;

export function AiReviewInbox({
  items,
  className,
  emptyMessage = "Nothing is awaiting review.",
}: {
  items: readonly AiReviewInboxItem[];
  className?: string;
  emptyMessage?: string;
}) {
  if (items.length === 0) {
    return <p className={cn("text-sm text-muted-foreground", className)}>{emptyMessage}</p>;
  }
  return (
    <ul className={cn("divide-y divide-line rounded-[var(--radius-control)] border border-line", className)}>
      {items.map((item) => (
        <li key={item.artifactId}>
          <Link
            href={item.href}
            className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-paper/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{item.taskLabel}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {item.matterReference ?? "No matter"} &middot; {item.ageLabel}
              </span>
            </span>
            <Badge variant={riskBadgeVariant(item.risk)}>{RISK_LABELS[item.risk]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

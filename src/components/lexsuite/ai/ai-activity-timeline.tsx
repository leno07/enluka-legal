import { cn } from "@/lib/utils";

/**
 * A chronological record of governed AI activity on a matter (Milestone 3M, s.7).
 * Shows what was generated, reviewed, approved, rejected or actioned, and by whom,
 * so the AI's involvement is always auditable at a glance. Presentational; the
 * parent supplies firm-scoped, safe metadata only (no prompts or model reasoning).
 */
export type AiActivityEntry = Readonly<{
  id: string;
  at: string; // ISO
  actor: string; // display name or "System"
  action: string; // e.g. "Generated a client update draft"
}>;

export function AiActivityTimeline({
  entries,
  className,
}: {
  entries: readonly AiActivityEntry[];
  className?: string;
}) {
  if (entries.length === 0) {
    return <p className={cn("text-sm text-muted-foreground", className)}>No AI activity recorded yet.</p>;
  }
  return (
    <ol className={cn("space-y-3", className)}>
      {entries.map((entry) => {
        const at = new Date(entry.at);
        const label = Number.isNaN(at.getTime()) ? entry.at : at.toLocaleString();
        return (
          <li key={entry.id} className="flex gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm text-foreground">{entry.action}</p>
              <p className="text-xs text-muted-foreground">
                {entry.actor} &middot; {label}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

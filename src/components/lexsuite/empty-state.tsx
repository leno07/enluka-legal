import type { LucideIcon } from "lucide-react";

/**
 * Purposeful empty state (Milestone 2A): one clear message and one clear action.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line bg-surface px-6 py-12 text-center">
      {Icon ? <Icon className="mb-3 size-8 text-muted-ink" aria-hidden /> : null}
      <h3 className="font-serif text-lg text-ink">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-muted-ink">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

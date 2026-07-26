import { cn } from "@/lib/utils";

/**
 * Status label (Milestone 2A). Status is conveyed by TEXT plus a shape marker —
 * never by colour alone (WCAG). The label text is always the primary signal.
 */
export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

const dot: Record<StatusTone, string> = {
  neutral: "bg-slate-400",
  info: "bg-brand",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

const text: Record<StatusTone, string> = {
  neutral: "text-ink-800",
  info: "text-brand-700",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium",
        text[tone],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot[tone])} aria-hidden />
      {children}
    </span>
  );
}

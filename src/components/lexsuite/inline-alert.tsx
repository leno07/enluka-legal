import { Info, TriangleAlert, CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Inline alert (Milestone 2A). Communicates with an icon AND a text label, not
 * colour alone. Assertive variants use role="alert"; the rest use role="status".
 */
type Variant = "info" | "warning" | "danger" | "success";

const config = {
  info: { icon: Info, label: "Note", cls: "border-line bg-surface text-ink-800", iconCls: "text-brand" },
  warning: { icon: TriangleAlert, label: "Warning", cls: "border-warning/40 bg-warning/5 text-ink-800", iconCls: "text-warning" },
  danger: { icon: CircleAlert, label: "Problem", cls: "border-danger/40 bg-danger/5 text-ink-800", iconCls: "text-danger" },
  success: { icon: CircleCheck, label: "Done", cls: "border-success/40 bg-success/5 text-ink-800", iconCls: "text-success" },
} as const;

export function InlineAlert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: Variant;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const c = config[variant];
  const Icon = c.icon;
  return (
    <div
      role={variant === "danger" || variant === "warning" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-[var(--radius-control)] border p-3 text-sm", c.cls, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", c.iconCls)} aria-hidden />
      <div className="min-w-0">
        <span className="sr-only">{c.label}: </span>
        {title ? <span className="font-medium">{title}</span> : null}
        {title && children ? " " : null}
        {children}
      </div>
    </div>
  );
}

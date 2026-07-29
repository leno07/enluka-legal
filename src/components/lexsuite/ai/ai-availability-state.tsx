import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { WorkspaceAvailability } from "@/lib/workspaces/workspace-view-model";

/**
 * Renders a workspace section's availability as explicit TEXT (Milestone 3M, s.7,
 * s.20). It exists so an interface never conflates "no results" with "could not
 * load" or "withheld by policy" — each is a different message to a legal user.
 */
const LABELS: Readonly<Record<WorkspaceAvailability, string>> = {
  operational: "Up to date",
  degraded: "Partial data",
  unavailable: "Could not load",
  "policy-restricted": "Restricted",
  "action-required": "Action required",
};

const VARIANTS: Readonly<Record<WorkspaceAvailability, "secondary" | "outline" | "destructive">> = {
  operational: "secondary",
  degraded: "outline",
  unavailable: "destructive",
  "policy-restricted": "outline",
  "action-required": "destructive",
};

export function AiAvailabilityState({
  availability,
  note,
  className,
}: {
  availability: WorkspaceAvailability;
  note?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Badge variant={VARIANTS[availability]}>{LABELS[availability]}</Badge>
      {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </span>
  );
}

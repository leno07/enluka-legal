import { cn } from "@/lib/utils";

/**
 * The assumptions an AI draft has made (Milestone 3M, s.7). Surfacing assumptions
 * is a governance requirement: a reviewer must see what the model took for granted
 * before relying on the output. Renders an explicit empty state rather than hiding.
 */
export function AiAssumptionList({
  assumptions,
  className,
}: {
  assumptions: readonly string[];
  className?: string;
}) {
  return (
    <div className={cn("text-sm", className)}>
      <h4 className="font-medium text-ink">Assumptions</h4>
      {assumptions.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">No assumptions were recorded.</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground/90">
          {assumptions.map((assumption, index) => (
            <li key={index}>{assumption}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

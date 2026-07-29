import { cn } from "@/lib/utils";

/**
 * What an AI draft has deliberately left out (Milestone 3M, s.7). Omissions matter
 * as much as content: a client update that silently drops privileged material must
 * say so, so the reviewer knows what to add. Renders an explicit empty state.
 */
export function AiOmissionList({
  omissions,
  className,
}: {
  omissions: readonly string[];
  className?: string;
}) {
  return (
    <div className={cn("text-sm", className)}>
      <h4 className="font-medium text-ink">Omitted information</h4>
      {omissions.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">Nothing was flagged as omitted.</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-foreground/90">
          {omissions.map((omission, index) => (
            <li key={index}>{omission}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

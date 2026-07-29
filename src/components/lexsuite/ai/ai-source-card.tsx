import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A single AI evidence source (Milestone 3M, s.7). Shows the source title, its
 * locator (page/section) and an optional short excerpt. It NEVER exposes storage
 * keys, signed URLs or cross-firm sources — only the authorised, human-readable
 * citation the pipeline already validated the current user may see.
 */
export type AiSource = Readonly<{
  sourceTitle: string;
  locator: string;
  excerpt?: string;
}>;

export function AiSourceCard({ source, className }: { source: AiSource; className?: string }) {
  return (
    <article
      className={cn(
        "rounded-[var(--radius-control)] border border-line bg-white p-3 text-sm",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{source.sourceTitle}</p>
          <p className="text-xs text-muted-foreground">{source.locator}</p>
          {source.excerpt ? (
            <p className="mt-1 line-clamp-3 text-xs text-foreground/80">&ldquo;{source.excerpt}&rdquo;</p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

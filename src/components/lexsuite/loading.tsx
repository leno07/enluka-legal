import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Inline loading indicator with an accessible live-region label. */
export function Spinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <span role="status" aria-live="polite" className={cn("inline-flex items-center gap-2 text-sm text-muted-ink", className)}>
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      <span aria-hidden>{label}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Centred full-region loading state that does not shift surrounding layout. */
export function PageLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner label={label} />
    </div>
  );
}

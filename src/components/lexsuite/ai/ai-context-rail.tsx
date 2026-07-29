import { cn } from "@/lib/utils";

/**
 * A contextual AI assistant rail (Milestone 3M, s.7). A slim side region that
 * hosts the command bar and governed suggestions alongside a matter or document,
 * without becoming a free-roaming chatbot. It is a layout container: the parent
 * places a governed {@link AiCommandBar} and review components inside. Rendered
 * only behind the ai_contextual_assistant flag by the caller.
 */
export function AiContextRail({
  title = "Enluka AI",
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <aside
      aria-label="AI assistant"
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius-control)] border border-line bg-paper/50 p-4",
        className,
      )}
    >
      <h2 className="font-serif text-lg text-ink">{title}</h2>
      {children}
      <p className="mt-auto border-t border-line pt-3 text-xs text-muted-foreground">
        Governed assistance. Every output is source-linked and reviewed by a person before it is
        relied upon.
      </p>
    </aside>
  );
}

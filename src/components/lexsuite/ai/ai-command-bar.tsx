"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A governed AI command input (Milestone 3M, s.7, s.11). It lets a user ASK for
 * governed assistance ("Ask this matter", "What changed since my last visit?").
 * It never executes a material action: submitting only requests a draft or answer
 * that returns for human review. A standing note makes that explicit. The parent
 * wires onSubmit to the governed run pipeline.
 */
export function AiCommandBar({
  onSubmit,
  suggestions = [],
  placeholder = "Ask this matter a question",
  disabled = false,
  className,
}: {
  onSubmit: (prompt: string) => void;
  suggestions?: readonly string[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [value, setValue] = useState("");

  const submit = (prompt: string) => {
    const trimmed = prompt.trim();
    if (trimmed.length === 0 || disabled) return;
    onSubmit(trimmed);
    setValue("");
  };

  return (
    <section aria-label="Governed AI assistant" className={cn("space-y-2", className)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(value);
        }}
        className="flex items-center gap-2"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-brand/10 text-brand">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <label htmlFor="ai-command-input" className="sr-only">
          Ask this matter
        </label>
        <Input
          id="ai-command-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
        />
        <Button type="submit" disabled={disabled || value.trim().length === 0}>
          Ask
        </Button>
      </form>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => submit(suggestion)}
              disabled={disabled}
              className="rounded-full border border-line px-3 py-1 text-xs text-foreground transition-colors hover:bg-paper/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Responses are AI-generated for your review and never take any action on your matter by
        themselves.
      </p>
    </section>
  );
}

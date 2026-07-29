"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { AiSourceCard, type AiSource } from "./ai-source-card";

/**
 * An accessible drawer listing the evidence behind an AI result (Milestone 3M,
 * s.7, s.16, s.20). Opened from a review, it shows every authorised source so a
 * reviewer can check the output against it before approving. Uses the shared Sheet
 * primitive, which manages focus trapping, Escape-to-close and a labelled dialog.
 */
export function AiEvidenceDrawer({
  sources,
  triggerLabel = "Open evidence",
}: {
  sources: readonly AiSource[];
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {triggerLabel} ({sources.length})
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Evidence</SheetTitle>
            <SheetDescription>
              The authorised sources this AI result cites. Check the output against them before
              relying on it.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 p-4">
            {sources.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No supporting evidence was cited. Treat this output as unverified.
              </p>
            ) : (
              sources.map((source, index) => <AiSourceCard key={index} source={source} />)
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

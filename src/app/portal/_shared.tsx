"use client";

import { useCallback, useState } from "react";
import { useApi } from "@/hooks/use-api";

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const MATTER_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "In progress",
  ON_HOLD: "On hold",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
};

/** Client-friendly labels and tone classes for a key date / direction status. */
export const EVENT_STATUS: Record<string, { label: string; className: string }> = {
  ON_TRACK: { label: "On track", className: "bg-brand/10 text-brand" },
  AT_RISK: { label: "Needs attention", className: "bg-brass/15 text-brass" },
  OVERDUE: { label: "Overdue", className: "bg-rose-100 text-rose-700" },
  BREACH: { label: "Overdue", className: "bg-rose-100 text-rose-700" },
  COMPLETED: { label: "Completed", className: "bg-brand/10 text-brand" },
  CONFIRMED: { label: "Scheduled", className: "bg-brand/10 text-brand" },
  AMENDED: { label: "Scheduled", className: "bg-brand/10 text-brand" },
};

export function eventStatus(status: string): { label: string; className: string } {
  return EVENT_STATUS[status] ?? { label: status.replace(/_/g, " ").toLowerCase(), className: "bg-paper text-muted-ink" };
}

/** Opens a document via a short-lived presigned URL. Tracks the id being fetched. */
export function useDocumentDownload() {
  const { apiFetch } = useApi();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback(
    async (documentId: string) => {
      setPendingId(documentId);
      setError(null);
      try {
        const res = (await apiFetch(`/api/portal/documents/${documentId}/download`)) as { url: string };
        window.open(res.url, "_blank", "noopener,noreferrer");
      } catch {
        setError("We could not open that document. Please try again.");
      } finally {
        setPendingId(null);
      }
    },
    [apiFetch],
  );

  return { open, pendingId, error };
}

"use client";

import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ShieldAlert, ShieldCheck } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { SectionHeading } from "../section-heading";
import { StatusBadge } from "../status-badge";
import { InlineAlert } from "../inline-alert";
import type { RetentionVM } from "@/lib/document-lifecycle/types";

const DISPOSITIONS = [
  ["REVIEW", "Review (default)"],
  ["RETAIN", "Retain"],
  ["DESTROY", "Propose for destruction (review only)"],
  ["TRANSFER", "Transfer"],
] as const;

/**
 * Retention + legal-hold panel (Milestone 2C2B, Part I). Retention is metadata
 * only — destruction is NOT automated. Legal hold blocks destruction and requires
 * an elevated role; releasing it requires a reason and confirmation. Status is
 * shown with text + badge, never colour alone.
 */
export function RetentionPanel({ documentId }: { documentId: string }) {
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const key = ["document-retention", documentId];

  const { data, isLoading, isError } = useQuery<RetentionVM>({
    queryKey: key,
    queryFn: () => apiFetch(`/api/documents/${documentId}/retention`),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: key });

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5" aria-labelledby="retention-heading">
      <div className="mb-3 flex items-center gap-2">
        <Archive className="size-4 text-brand" aria-hidden />
        <SectionHeading title="Retention &amp; legal hold" />
        <span id="retention-heading" className="sr-only">Retention and legal hold</span>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-ink" role="status">Loading retention…</p>
      ) : isError || !data ? (
        <InlineAlert variant="danger" title="Unable to load retention">Please try again shortly.</InlineAlert>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {data.legalHold ? (
              <StatusBadge tone="danger">On legal hold</StatusBadge>
            ) : (
              <StatusBadge tone="neutral">No legal hold</StatusBadge>
            )}
            {data.policyMissing ? (
              <StatusBadge tone="warning">No retention policy applied</StatusBadge>
            ) : (
              <StatusBadge tone="info">{data.disposition}</StatusBadge>
            )}
          </div>

          {data.legalHold ? (
            <InlineAlert variant="warning" title="This document is under legal hold">
              It cannot be deleted or destroyed while the hold is active.
              {data.legalHoldReason ? ` Reason: ${data.legalHoldReason}.` : ""}
              {data.legalHoldSetBy ? ` Set by ${data.legalHoldSetBy}.` : ""}
            </InlineAlert>
          ) : null}

          <dl className="divide-y divide-line text-sm">
            <Row label="Classification" value={data.classification || "Not classified"} />
            <Row label="Disposition" value={data.disposition} />
            <Row
              label="Review date"
              value={data.reviewAt ? new Date(data.reviewAt).toLocaleDateString("en-GB") : "Not set"}
            />
            {data.reviewNote ? <Row label="Note" value={data.reviewNote} /> : null}
          </dl>

          <p className="text-xs text-muted-ink">
            Destruction is <strong>not automated</strong> in this system. A “propose for
            destruction” disposition is a review action only; deletion always requires an
            approved, manual, audited process.
          </p>

          <div className="flex flex-wrap gap-2">
            {data.canEditRetention ? (
              <RetentionDialog documentId={documentId} current={data} onDone={refresh} />
            ) : null}
            {data.canManageLegalHold ? (
              data.legalHold ? (
                <ReleaseHoldDialog documentId={documentId} onDone={refresh} />
              ) : (
                <ApplyHoldDialog documentId={documentId} onDone={refresh} />
              )
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="text-muted-ink">{label}</dt>
      <dd className="min-w-0 break-words text-right text-ink">{value}</dd>
    </div>
  );
}

function RetentionDialog({
  documentId,
  current,
  onDone,
}: {
  documentId: string;
  current: RetentionVM;
  onDone: () => void;
}) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [classification, setClassification] = useState(current.classification ?? "");
  const [disposition, setDisposition] = useState(current.disposition);
  const [reviewAt, setReviewAt] = useState(current.reviewAt ? current.reviewAt.slice(0, 10) : "");
  const [reviewNote, setReviewNote] = useState(current.reviewNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClassification(current.classification ?? "");
      setDisposition(current.disposition);
      setReviewAt(current.reviewAt ? current.reviewAt.slice(0, 10) : "");
      setReviewNote(current.reviewNote ?? "");
    }
  }, [open, current]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!classification.trim()) return setError("A classification is required.");
    setBusy(true);
    try {
      await apiFetch(`/api/documents/${documentId}/retention`, {
        method: "PUT",
        body: JSON.stringify({
          classification: classification.trim(),
          disposition,
          reviewAt: reviewAt ? new Date(reviewAt).toISOString() : null,
          reviewNote: reviewNote.trim() || null,
        }),
      });
      setOpen(false);
      onDone();
    } catch {
      setError("Unable to save retention. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">Edit retention</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Retention classification</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <InlineAlert variant="danger" title="Could not save">{error}</InlineAlert> : null}
          <div className="space-y-1.5">
            <Label htmlFor="ret-class">Classification</Label>
            <Input id="ret-class" value={classification} onChange={(e) => setClassification(e.target.value)} placeholder="e.g. Client file — litigation" />
            <p className="text-xs text-muted-ink">
              Use your firm’s approved retention labels. This system does not calculate legal
              retention periods.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ret-disp">Proposed disposition</Label>
            <select
              id="ret-disp"
              value={disposition}
              onChange={(e) => setDisposition(e.target.value as RetentionVM["disposition"])}
              className="h-9 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
            >
              {DISPOSITIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ret-review">Review date</Label>
            <Input id="ret-review" type="date" value={reviewAt} onChange={(e) => setReviewAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ret-note">Note</Label>
            <Textarea id="ret-note" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={2} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} aria-busy={busy}>{busy ? "Saving…" : "Save retention"}</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ApplyHoldDialog({ documentId, onDone }: { documentId: string; onDone: () => void }) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (reason.trim().length < 3) return setError("A reason is required.");
    setBusy(true);
    try {
      await apiFetch(`/api/documents/${documentId}/legal-hold`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      setOpen(false);
      onDone();
    } catch {
      setError("Unable to apply the hold. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><ShieldAlert className="size-4" aria-hidden /> Apply legal hold</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply legal hold</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <InlineAlert variant="danger" title="Could not apply">{error}</InlineAlert> : null}
          <p className="text-sm text-muted-ink">
            A hold prevents this document from being deleted or destroyed until it is released.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="hold-reason">Reason</Label>
            <Textarea id="hold-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} required />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} aria-busy={busy}>{busy ? "Applying…" : "Apply hold"}</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReleaseHoldDialog({ documentId, onDone }: { documentId: string; onDone: () => void }) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (reason.trim().length < 3) return setError("A reason is required to release the hold.");
    setBusy(true);
    try {
      await apiFetch(`/api/documents/${documentId}/legal-hold`, {
        method: "DELETE",
        body: JSON.stringify({ reason: reason.trim(), confirm: true }),
      });
      setOpen(false);
      onDone();
    } catch {
      setError("Unable to release the hold. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><ShieldCheck className="size-4" aria-hidden /> Release hold</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Release legal hold?</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <InlineAlert variant="danger" title="Could not release">{error}</InlineAlert> : null}
          <p className="text-sm text-muted-ink">
            Releasing the hold allows this document to be deleted again. This action is audited.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="release-reason">Reason for release</Label>
            <Textarea id="release-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} required />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} aria-busy={busy}>{busy ? "Releasing…" : "Confirm release"}</Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

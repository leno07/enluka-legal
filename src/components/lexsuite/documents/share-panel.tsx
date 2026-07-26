"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Share2, Link2, Copy, Ban } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { DocumentSharesVM } from "@/lib/document-lifecycle/types";

/**
 * Secure sharing panel (Milestone 2C2B, Part L). Creates time-limited bearer
 * links; the raw link is shown ONCE at creation (it cannot be reconstructed from
 * the stored hash). Lists active/expired/revoked shares and allows revocation.
 * This is NOT a full client portal.
 */
export function SharePanel({ documentId }: { documentId: string }) {
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const key = ["document-shares", documentId];

  const { data, isLoading, isError } = useQuery<DocumentSharesVM>({
    queryKey: key,
    queryFn: () => apiFetch(`/api/documents/${documentId}/shares`),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const revoke = async (shareId: string) => {
    try {
      await apiFetch(`/api/documents/${documentId}/shares/${shareId}`, { method: "DELETE" });
      refresh();
    } catch {
      /* keep page usable */
    }
  };

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5" aria-labelledby="share-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Share2 className="size-4 text-brand" aria-hidden />
          <SectionHeading title="Secure sharing" />
          <span id="share-heading" className="sr-only">Secure sharing</span>
        </div>
        {data?.canCreateShare ? (
          <CreateShareDialog
            documentId={documentId}
            maxDays={data.maxExpiryDays}
            defaultDays={data.defaultExpiryDays}
            onDone={refresh}
          />
        ) : null}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-ink" role="status">Loading shares…</p>
      ) : isError || !data ? (
        <InlineAlert variant="danger" title="Unable to load shares">Please try again shortly.</InlineAlert>
      ) : data.shares.length === 0 ? (
        <p className="text-sm text-muted-ink">No secure links have been created for this document.</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.shares.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={s.active ? "success" : s.status === "REVOKED" ? "neutral" : "warning"}>
                    {s.active ? "Active" : s.status === "REVOKED" ? "Revoked" : "Expired"}
                  </StatusBadge>
                  <span className="text-xs text-muted-ink">
                    Expires {new Date(s.expiresAt).toLocaleString("en-GB")}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-muted-ink">
                  {s.downloadCount} download(s)
                  {s.maximumDownloads ? ` of ${s.maximumDownloads} max` : ""}
                  {s.createdBy ? ` · created by ${s.createdBy}` : ""}
                </div>
              </div>
              {s.canRevoke ? (
                <Button variant="outline" size="sm" onClick={() => revoke(s.id)}>
                  <Ban className="size-4" aria-hidden /> Revoke
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CreateShareDialog({
  documentId,
  maxDays,
  defaultDays,
  onDone,
}: {
  documentId: string;
  maxDays: number;
  defaultDays: number;
  onDone: () => void;
}) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState(defaultDays);
  const [maxDownloads, setMaxDownloads] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function reset() {
    setCreatedLink(null);
    setCopied(false);
    setMaxDownloads("");
    setExpiresInDays(defaultDays);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        body: JSON.stringify({
          expiresInDays,
          ...(maxDownloads ? { maximumDownloads: Number(maxDownloads) } : {}),
        }),
      });
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setCreatedLink(`${origin}/share/document/${res.token}`);
      onDone();
    } catch {
      setError("Unable to create the link. Legal hold or permissions may prevent sharing.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm"><Link2 className="size-4" aria-hidden /> Create secure link</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a secure link</DialogTitle>
        </DialogHeader>

        {createdLink ? (
          <div className="space-y-4">
            <InlineAlert variant="warning" title="Copy this link now">
              This link is shown only once and cannot be retrieved again. Anyone with this
              link may access the document until it expires or is revoked. Share it only
              through an approved channel.
            </InlineAlert>
            <div className="flex items-center gap-2">
              <Input readOnly value={createdLink} aria-label="Secure link" className="font-mono text-xs" />
              <Button type="button" variant="outline" size="sm" onClick={copy} aria-label="Copy secure link">
                <Copy className="size-4" aria-hidden /> {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => { setOpen(false); reset(); }}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error ? <InlineAlert variant="danger" title="Could not create link">{error}</InlineAlert> : null}
            <div className="space-y-1.5">
              <Label htmlFor="share-expiry">Expires in (days)</Label>
              <Input
                id="share-expiry"
                type="number"
                min={1}
                max={maxDays}
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
              />
              <p className="text-xs text-muted-ink">Maximum {maxDays} days.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="share-max">Maximum downloads (optional)</Label>
              <Input
                id="share-max"
                type="number"
                min={1}
                value={maxDownloads}
                onChange={(e) => setMaxDownloads(e.target.value)}
                placeholder="Unlimited"
              />
            </div>
            <p className="text-xs text-muted-ink">
              Anyone with this link may access the document until it expires or is revoked.
              You must share the link through an approved channel.
            </p>
            <DialogFooter>
              <Button type="submit" disabled={busy} aria-busy={busy}>{busy ? "Creating…" : "Create link"}</Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

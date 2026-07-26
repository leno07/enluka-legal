"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Upload, RotateCcw, Download, GitCompare } from "lucide-react";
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
import { isAllowedUpload, MAX_UPLOAD_BYTES } from "@/lib/document-workspace/security";
import type {
  DocumentVersionHistoryVM,
  VersionComparisonVM,
} from "@/lib/document-lifecycle/types";

/**
 * Version history panel (Milestone 2C2B, Part G/H). Shown only when the versioning
 * flag is on. Lists versions, marks the current one (text + badge, not colour
 * alone), and offers upload-new-version, restore (confirmed) and comparison. It
 * never shows checksums or storage identifiers.
 */
export function VersionHistoryPanel({ documentId }: { documentId: string }) {
  const { apiFetch } = useApi();
  const qc = useQueryClient();
  const key = ["document-versions", documentId];

  const { data, isLoading, isError } = useQuery<DocumentVersionHistoryVM>({
    queryKey: key,
    queryFn: () => apiFetch(`/api/documents/${documentId}/versions`),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["document-detail", documentId] });
  };

  const downloadVersion = async (versionId: string) => {
    try {
      const res = await apiFetch(`/api/documents/${documentId}/versions/${versionId}/download`);
      if (res?.url) window.open(res.url, "_blank", "noopener,noreferrer");
    } catch {
      /* keep the page usable */
    }
  };

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5" aria-labelledby="version-history-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="size-4 text-brand" aria-hidden />
          <SectionHeading title="Version history" />
          <span id="version-history-heading" className="sr-only">Version history</span>
        </div>
        {data?.canUploadVersion ? (
          <UploadVersionDialog documentId={documentId} onDone={refresh} />
        ) : null}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-ink" role="status">Loading versions…</p>
      ) : isError ? (
        <InlineAlert variant="danger" title="Unable to load versions">Please try again shortly.</InlineAlert>
      ) : !data || data.versions.length === 0 ? (
        <p className="text-sm text-muted-ink">
          No version history yet. The current file becomes version 1 once backfilled or
          when a new version is uploaded.
        </p>
      ) : (
        <>
          <p className="mb-2 text-sm text-ink">
            Current version:{" "}
            <span className="font-medium">
              {data.currentVersionNumber ? `v${data.currentVersionNumber}` : "None"}
            </span>
          </p>
          <ul className="divide-y divide-line">
            {data.versions.map((v) => (
              <li key={v.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink">v{v.versionNumber}</span>
                    {v.isCurrent ? <StatusBadge tone="success">Current</StatusBadge> : (
                      <StatusBadge tone="neutral">{v.status}</StatusBadge>
                    )}
                  </div>
                  <div className="mt-0.5 break-words text-xs text-muted-ink">
                    {v.originalFileName} · {v.sizeLabel} ·{" "}
                    {new Date(v.uploadedAt).toLocaleDateString("en-GB")}
                    {v.uploadedBy ? ` · ${v.uploadedBy}` : ""}
                  </div>
                  {v.note ? <div className="mt-0.5 text-xs text-muted-ink">{v.note}</div> : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {v.canDownload ? (
                    <Button variant="outline" size="sm" onClick={() => downloadVersion(v.id)}>
                      <Download className="size-4" aria-hidden /> Download
                    </Button>
                  ) : null}
                  {v.canRestore ? (
                    <RestoreVersionButton
                      documentId={documentId}
                      versionNumber={v.versionNumber}
                      onDone={refresh}
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {data.versions.length >= 2 ? (
            <CompareVersions documentId={documentId} versions={data.versions.map((v) => v.versionNumber)} />
          ) : null}
        </>
      )}
    </section>
  );
}

function UploadVersionDialog({ documentId, onDone }: { documentId: string; onDone: () => void }) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Choose a file to upload.");
    if (file.size > MAX_UPLOAD_BYTES) return setError("This file is larger than the 100MB limit.");
    if (!isAllowedUpload(file.name, file.type || "application/octet-stream")) {
      return setError("This file type is not permitted.");
    }
    setBusy(true);
    try {
      const intent = await apiFetch(`/api/documents/${documentId}/versions`, {
        method: "POST",
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSize: file.size,
        }),
      });
      const put = await fetch(intent.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) throw new Error("upload failed");
      await apiFetch(`/api/documents/${documentId}/versions/complete`, {
        method: "POST",
        body: JSON.stringify({ versionId: intent.versionId }),
      });
      setOpen(false);
      setFile(null);
      onDone();
    } catch {
      setError("The new version could not be uploaded. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Upload className="size-4" aria-hidden /> Upload new version</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload a new version</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <InlineAlert variant="danger" title="Could not upload">{error}</InlineAlert> : null}
          <div className="space-y-1.5">
            <Label htmlFor="ver-file">File</Label>
            <Input
              id="ver-file"
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              aria-describedby="ver-file-help"
            />
            <p id="ver-file-help" className="text-xs text-muted-ink">
              The previous version is kept in history. Files are not virus-scanned in this environment.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? "Uploading…" : "Upload version"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RestoreVersionButton({
  documentId,
  versionNumber,
  onDone,
}: {
  documentId: string;
  versionNumber: number;
  onDone: () => void;
}) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function restore() {
    setBusy(true);
    try {
      await apiFetch(`/api/documents/${documentId}/versions/restore`, {
        method: "POST",
        body: JSON.stringify({ versionNumber }),
      });
      setOpen(false);
      onDone();
    } catch {
      /* keep page usable */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><RotateCcw className="size-4" aria-hidden /> Restore</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Restore version {versionNumber}?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-ink">
          This creates a new current version from v{versionNumber}. Existing history is
          preserved — nothing is deleted.
        </p>
        <DialogFooter>
          <Button onClick={restore} disabled={busy} aria-busy={busy}>
            {busy ? "Restoring…" : "Restore version"}
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CompareVersions({ documentId, versions }: { documentId: string; versions: number[] }) {
  const { apiFetch } = useApi();
  const [base, setBase] = useState(versions[1]);
  const [compare, setCompare] = useState(versions[0]);
  const [result, setResult] = useState<VersionComparisonVM | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      const res = await apiFetch(
        `/api/documents/${documentId}/versions/compare?base=${base}&compare=${compare}`,
      );
      setResult(res);
    } catch {
      /* keep page usable */
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="mb-2 flex items-center gap-2">
        <GitCompare className="size-4 text-brand" aria-hidden />
        <SectionHeading title="Compare versions" />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="cmp-base">Base</Label>
          <select
            id="cmp-base"
            value={base}
            onChange={(e) => setBase(Number(e.target.value))}
            className="h-9 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
          >
            {versions.map((n) => <option key={n} value={n}>v{n}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cmp-compare">Compare</Label>
          <select
            id="cmp-compare"
            value={compare}
            onChange={(e) => setCompare(Number(e.target.value))}
            className="h-9 rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
          >
            {versions.map((n) => <option key={n} value={n}>v{n}</option>)}
          </select>
        </div>
        <Button size="sm" onClick={run} disabled={busy || base === compare} aria-busy={busy}>
          {busy ? "Comparing…" : "Compare"}
        </Button>
      </div>

      {result ? <ComparisonResult result={result} /> : null}
    </div>
  );
}

function ComparisonResult({ result }: { result: VersionComparisonVM }) {
  return (
    <div className="mt-4 space-y-4">
      <div>
        <h4 className="mb-2 text-sm font-medium text-ink">Metadata</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-muted-ink">
                <th className="py-1 pr-4 font-normal">Field</th>
                <th className="py-1 pr-4 font-normal">v{result.baseVersionNumber}</th>
                <th className="py-1 pr-4 font-normal">v{result.compareVersionNumber}</th>
                <th className="py-1 font-normal">Changed</th>
              </tr>
            </thead>
            <tbody>
              {result.metadata.map((row) => (
                <tr key={row.field} className="border-t border-line">
                  <td className="py-1 pr-4 text-muted-ink">{row.field}</td>
                  <td className="py-1 pr-4 break-words text-ink">{row.base ?? "—"}</td>
                  <td className="py-1 pr-4 break-words text-ink">{row.compare ?? "—"}</td>
                  <td className="py-1 text-ink">{row.changed ? "Changed" : "Same"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-xs text-muted-ink">
          {result.checksumComparable
            ? result.checksumMatch
              ? "Checksums match — file contents are identical."
              : "Checksums differ — file contents changed."
            : "Checksum comparison unavailable for these versions."}
        </p>
      </div>

      <div>
        <h4 className="mb-2 text-sm font-medium text-ink">Text comparison</h4>
        {result.textComparison.supported ? (
          <div className="overflow-x-auto rounded-[var(--radius-control)] border border-line bg-paper">
            <pre className="min-w-full p-3 text-xs leading-relaxed">
              {result.textComparison.lines.map((line, i) => {
                const label =
                  line.kind === "added" ? "＋ added" : line.kind === "removed" ? "－ removed" : "  unchanged";
                const cls =
                  line.kind === "added"
                    ? "text-emerald-700"
                    : line.kind === "removed"
                    ? "text-rose-700"
                    : "text-ink";
                return (
                  <div key={i} className={cls}>
                    <span className="sr-only">{label}: </span>
                    <span aria-hidden>{line.kind === "added" ? "+ " : line.kind === "removed" ? "- " : "  "}</span>
                    {line.text || " "}
                  </div>
                );
              })}
            </pre>
            {result.textComparison.truncated ? (
              <p className="border-t border-line p-2 text-xs text-muted-ink">
                Comparison truncated for length.
              </p>
            ) : null}
          </div>
        ) : (
          <InlineAlert variant="info" title="Comparison unavailable for this file type">
            {result.textComparison.reason}
          </InlineAlert>
        )}
      </div>
    </div>
  );
}

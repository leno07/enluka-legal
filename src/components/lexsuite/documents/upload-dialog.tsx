"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Upload } from "lucide-react";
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
} from "@/components/ui/dialog";
import { InlineAlert } from "../inline-alert";
import { isAllowedUpload, MAX_UPLOAD_BYTES } from "@/lib/document-workspace/security";

interface MatterOption {
  id: string;
  reference: string;
  title: string;
}

const CATEGORIES = [
  ["OTHER", "Other"],
  ["COURT_ORDER", "Court order"],
  ["WITNESS_STATEMENT", "Witness statement"],
  ["EXPERT_REPORT", "Expert report"],
  ["CORRESPONDENCE", "Correspondence"],
  ["EVIDENCE", "Evidence"],
  ["PLEADING", "Pleading"],
  ["APPLICATION", "Application"],
] as const;

/**
 * Upload dialog (Milestone 2C2A). Reuses the existing presigned flow: request an
 * intent (server validates matter ownership + allow-list + size, generates the
 * key), then PUT the file to the short-lived signed URL. Prevents duplicate
 * submission; shows progress and safe errors.
 */
export function UploadDocumentDialog({
  defaultMatterId,
  onUploaded,
}: {
  defaultMatterId?: string;
  onUploaded?: () => void;
}) {
  const { apiFetch } = useApi();
  const [open, setOpen] = useState(false);
  const [matterId, setMatterId] = useState(defaultMatterId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("OTHER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: matters } = useQuery<MatterOption[]>({
    queryKey: ["matters-for-upload"],
    queryFn: async () => {
      const res = await apiFetch("/api/matters");
      const rows = Array.isArray(res) ? res : (res?.data ?? []);
      return rows.map((m: MatterOption) => ({ id: m.id, reference: m.reference, title: m.title }));
    },
    enabled: open,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!matterId) return setError("Select a matter.");
    if (!file) return setError("Choose a file to upload.");
    if (file.size > MAX_UPLOAD_BYTES) return setError("This file is larger than the 100MB limit.");
    if (!isAllowedUpload(file.name, file.type || "application/octet-stream")) {
      return setError("This file type is not permitted.");
    }

    setBusy(true);
    try {
      const intent = await apiFetch("/api/documents/upload-intent", {
        method: "POST",
        body: JSON.stringify({
          matterId,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSize: file.size,
          category,
        }),
      });
      // PUT the bytes to the short-lived signed URL (no auth header — the URL is signed).
      const put = await fetch(intent.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) throw new Error("upload failed");
      setOpen(false);
      setFile(null);
      onUploaded?.();
    } catch {
      setError("Upload could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Upload className="size-4" aria-hidden /> Upload document
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload a document</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error ? <InlineAlert variant="danger" title="Could not upload">{error}</InlineAlert> : null}

          <div className="space-y-1.5">
            <Label htmlFor="up-matter">Matter</Label>
            <select
              id="up-matter"
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              className="h-9 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
            >
              <option value="">Select a matter…</option>
              {(matters ?? []).map((m) => (
                <option key={m.id} value={m.id}>{m.reference} — {m.title}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="up-file">File</Label>
            <Input
              id="up-file"
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              aria-describedby="up-file-help"
            />
            <p id="up-file-help" className="text-xs text-muted-ink">
              PDF, Office documents, images or text up to 100MB. Executable files are not accepted.
              Files are not virus-scanned in this environment.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="up-category">Document type</Label>
            <select
              id="up-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-sm"
            >
              {CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? "Uploading…" : "Upload"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

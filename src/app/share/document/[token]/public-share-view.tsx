"use client";

import { useEffect, useState } from "react";
import { FileText, ShieldAlert, Download } from "lucide-react";
import type { PublicSharedDocumentVM } from "@/lib/document-lifecycle/types";

/**
 * Public share view (Milestone 2C2B). No auth, no app shell. Shows the minimum
 * document name + a download action, or a single generic "unavailable" message for
 * every failure (expired / revoked / invalid / limit-reached) — it never discloses
 * why, nor whether the token ever existed.
 */
export function PublicShareView({ token }: { token: string }) {
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [doc, setDoc] = useState<PublicSharedDocumentVM | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/share/document/${encodeURIComponent(token)}`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error("unavailable");
        const data = await res.json();
        if (cancelled) return;
        setDoc(data.document ?? null);
        setDownloadUrl(data.downloadUrl ?? null);
        setState("ready");
      } catch {
        if (!cancelled) setState("unavailable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      {state === "loading" && (
        <p className="text-sm text-muted-ink" role="status">
          Checking this link…
        </p>
      )}

      {state === "unavailable" && (
        <div className="space-y-3">
          <ShieldAlert className="mx-auto size-10 text-muted-ink" aria-hidden />
          <h1 className="text-lg font-semibold text-ink">This link is unavailable</h1>
          <p className="text-sm text-muted-ink">
            It may have expired, been revoked, or reached its download limit. Please
            request a new link from the person who shared it.
          </p>
        </div>
      )}

      {state === "ready" && doc && (
        <div className="w-full space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
          <FileText className="mx-auto size-10 text-brand" aria-hidden />
          <div>
            <h1 className="break-words text-lg font-semibold text-ink">{doc.fileName}</h1>
            <p className="mt-1 text-sm text-muted-ink">{doc.sizeLabel}</p>
          </div>
          <dl className="space-y-1 text-xs text-muted-ink">
            <div>
              Link expires{" "}
              <time dateTime={doc.expiresAt}>
                {new Date(doc.expiresAt).toLocaleString("en-GB")}
              </time>
            </div>
            {typeof doc.downloadsRemaining === "number" && (
              <div>{doc.downloadsRemaining} download(s) remaining</div>
            )}
          </dl>
          {downloadUrl && (
            <a
              href={downloadUrl}
              className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              rel="noopener noreferrer"
            >
              <Download className="size-4" aria-hidden /> Download document
            </a>
          )}
          <p className="text-xs text-muted-ink">
            This document was shared with you securely. Do not forward this link.
          </p>
        </div>
      )}
    </main>
  );
}

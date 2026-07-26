import Link from "next/link";
import { ChevronLeft, Eye, Download, Layers } from "lucide-react";
import { PageHeading } from "../page-heading";
import { SectionHeading } from "../section-heading";
import { StatusBadge } from "../status-badge";
import { Button } from "@/components/ui/button";
import type { DocumentDetailViewModel } from "@/lib/document-workspace/types";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-ink">{label}</dt>
      <dd className="min-w-0 break-words text-right text-ink">{value}</dd>
    </div>
  );
}

export function DocumentDetailView({
  model,
  onPreview,
  onDownload,
  actions,
}: {
  model: DocumentDetailViewModel;
  onPreview?: () => void;
  onDownload?: () => void;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-[var(--space-page)]">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/documents" className="inline-flex items-center gap-1 text-muted-ink hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden /> Documents
        </Link>
      </nav>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <PageHeading
          eyebrow={model.matter.reference}
          title={model.name}
          description={`${model.matter.clientDisplayName} · ${model.matter.title}`}
          actions={
            <>
              {model.canPreview && onPreview ? (
                <Button variant="outline" size="sm" onClick={onPreview}><Eye className="size-4" aria-hidden /> Preview</Button>
              ) : null}
              {model.canDownload && onDownload ? (
                <Button variant="outline" size="sm" onClick={onDownload}><Download className="size-4" aria-hidden /> Download</Button>
              ) : null}
              {actions}
            </>
          }
        />
        <div className="mt-3">
          <StatusBadge tone="info">{model.status}</StatusBadge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <SectionHeading title="Details" />
          <dl className="divide-y divide-line">
            <Row label="Original file name" value={model.originalFileName} />
            <Row label="Type" value={model.documentType.replace("_", " ")} />
            <Row label="Format" value={model.mimeType} />
            <Row label="Size" value={model.sizeLabel} />
            <Row label="Uploaded" value={new Date(model.uploadedAt).toLocaleDateString("en-GB")} />
            <Row label="Uploaded by" value={model.uploadedBy ?? "Unknown"} />
            <Row label="Matter" value={`${model.matter.reference} — ${model.matter.title}`} />
          </dl>
          {model.description ? (
            <p className="mt-4 text-sm text-ink">{model.description}</p>
          ) : (
            <p className="mt-4 text-sm text-muted-ink">No description recorded</p>
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <div className="mb-3 flex items-center gap-2">
            <Layers className="size-4 text-brand" aria-hidden />
            <SectionHeading title="Bundle membership" />
          </div>
          {model.bundleMembership.length > 0 ? (
            <ul className="space-y-2">
              {model.bundleMembership.map((b) => (
                <li key={b.bundleId} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words text-ink">{b.bundleTitle}</span>
                  <StatusBadge tone={b.status === "FAILED" ? "danger" : b.status === "READY" ? "success" : "neutral"}>
                    {b.status}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-ink">Not included in any bundle.</p>
          )}
        </section>
      </div>
    </div>
  );
}

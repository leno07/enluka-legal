import Link from "next/link";
import { FileText, Eye, Download } from "lucide-react";
import { StatusBadge } from "../status-badge";
import { Button } from "@/components/ui/button";
import type { DocumentWorkspaceItem } from "@/lib/document-workspace/types";

const CATEGORY_LABELS: Record<string, string> = {
  COURT_ORDER: "Court order",
  WITNESS_STATEMENT: "Witness statement",
  EXPERT_REPORT: "Expert report",
  SKELETON_ARGUMENT: "Skeleton argument",
  CORRESPONDENCE: "Correspondence",
  EVIDENCE: "Evidence",
  PLEADING: "Pleading",
  APPLICATION: "Application",
  OTHER: "Other",
};

/**
 * A single document (Milestone 2C2A). Responsive; no storage paths or permanent
 * URLs; status is text + badge. Actions are real buttons/links (not hover-only).
 */
export function DocumentCard({
  item,
  onPreview,
  onDownload,
}: {
  item: DocumentWorkspaceItem;
  onPreview?: (item: DocumentWorkspaceItem) => void;
  onDownload?: (item: DocumentWorkspaceItem) => void;
}) {
  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <FileText className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0">
            <Link
              href={`/documents/${item.id}`}
              className="break-all font-medium text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {item.name}
            </Link>
            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-ink">
              <div><dt className="sr-only">Matter</dt><dd className="break-all">{item.matter.reference}</dd></div>
              <div><dt className="sr-only">Client</dt><dd className="break-words">{item.matter.clientDisplayName}</dd></div>
              <div><dt className="sr-only">Type</dt><dd>{CATEGORY_LABELS[item.documentType] ?? item.documentType}</dd></div>
              <div><dt className="sr-only">Size</dt><dd>{item.sizeLabel}</dd></div>
              <div>
                <dt className="sr-only">Uploaded</dt>
                <dd>{new Date(item.uploadedAt).toLocaleDateString("en-GB")}{item.uploadedBy ? ` · ${item.uploadedBy}` : ""}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StatusBadge tone="info">{item.status}</StatusBadge>
          {item.canPreview && onPreview ? (
            <Button variant="outline" size="sm" onClick={() => onPreview(item)} aria-label={`Preview ${item.name}`}>
              <Eye className="size-4" aria-hidden /> Preview
            </Button>
          ) : null}
          {item.canDownload && onDownload ? (
            <Button variant="outline" size="sm" onClick={() => onDownload(item)} aria-label={`Download ${item.name}`}>
              <Download className="size-4" aria-hidden /> Download
            </Button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

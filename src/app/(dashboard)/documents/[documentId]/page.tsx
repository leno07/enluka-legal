"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { DocumentDetailView } from "@/components/lexsuite/documents/document-detail-view";
import { VersionHistoryPanel } from "@/components/lexsuite/documents/version-history-panel";
import { RetentionPanel } from "@/components/lexsuite/documents/retention-panel";
import { SharePanel } from "@/components/lexsuite/documents/share-panel";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { PageLoading } from "@/components/lexsuite/loading";
import type { DocumentDetailViewModel } from "@/lib/document-workspace/types";

export default function DocumentDetailPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = use(params);
  const newShell = useFeatureFlag("new_app_shell");
  const workspace = useFeatureFlag("document_workspace_v2");
  const versioningFlag = useFeatureFlag("document_versioning");
  const sharingFlag = useFeatureFlag("document_secure_sharing");
  const enabled = newShell && workspace;
  const versioningEnabled = enabled && versioningFlag;
  const sharingEnabled = enabled && sharingFlag;
  const { apiFetch } = useApi();

  const { data, isLoading, isError, error } = useQuery<DocumentDetailViewModel>({
    queryKey: ["document-detail", documentId],
    queryFn: () => apiFetch(`/api/documents/${documentId}`),
    enabled,
  });

  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState icon={FileText} title="Document Workspace is not enabled" />
      </div>
    );
  }

  if (isLoading) return <PageLoading label="Loading document" />;

  if (isError) {
    const notFound = (error as Error)?.message?.toLowerCase().includes("not found");
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        {notFound ? (
          <EmptyState
            icon={FileText}
            title="Document not found"
            description="It may have moved, or you may not have access."
            action={<Link href="/documents" className="text-brand-700 hover:underline">Back to Documents</Link>}
          />
        ) : (
          <InlineAlert variant="danger" title="Unable to load this document">Please try again shortly.</InlineAlert>
        )}
      </div>
    );
  }

  if (!data) return null;

  const openSigned = async (mode: "preview" | "download") => {
    try {
      const res = await apiFetch(`/api/documents/${documentId}/download?mode=${mode}`);
      if (res?.url) window.open(res.url, "_blank", "noopener,noreferrer");
    } catch {
      // Silent — the page remains usable.
    }
  };

  return (
    <div className="space-y-6">
      <DocumentDetailView
        model={data}
        onPreview={() => openSigned("preview")}
        onDownload={() => openSigned("download")}
      />
      {(versioningEnabled || sharingEnabled) ? (
        <div className="mx-auto max-w-4xl space-y-6 px-[var(--space-page)] pb-[var(--space-page)]">
          {versioningEnabled ? <VersionHistoryPanel documentId={documentId} /> : null}
          {versioningEnabled ? <RetentionPanel documentId={documentId} /> : null}
          {sharingEnabled ? <SharePanel documentId={documentId} /> : null}
        </div>
      ) : null}
    </div>
  );
}

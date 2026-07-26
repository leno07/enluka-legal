"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { DocumentWorkspaceView } from "@/components/lexsuite/documents/document-workspace-view";
import { UploadDocumentDialog } from "@/components/lexsuite/documents/upload-dialog";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";
import { parseDocumentFilters } from "@/lib/document-workspace/filters";
import { documentCapabilities } from "@/lib/document-workspace/security";
import type {
  DocumentWorkspaceViewModel,
  DocumentWorkspaceItem,
} from "@/lib/document-workspace/types";

function DocumentsInner() {
  const newShell = useFeatureFlag("new_app_shell");
  const workspace = useFeatureFlag("document_workspace_v2");
  const enabled = newShell && workspace;

  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { apiFetch } = useApi();
  const queryClient = useQueryClient();

  const qs = searchParams.toString();
  const filters = parseDocumentFilters(new URLSearchParams(qs));

  const { data, isLoading, isError } = useQuery<DocumentWorkspaceViewModel>({
    queryKey: ["documents", qs],
    queryFn: () => apiFetch(`/api/documents?${qs}`),
    enabled,
  });

  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState icon={FileText} title="Document Workspace is not enabled" description="This view is being rolled out. Your existing pages remain available." />
      </div>
    );
  }

  const hrefFor = (patch: { type?: string | null; page?: number }) => {
    const p = new URLSearchParams(qs);
    if ("type" in patch) {
      if (patch.type) p.set("type", patch.type);
      else p.delete("type");
    }
    if (patch.page) p.set("page", String(patch.page));
    const s = p.toString();
    return s ? `${pathname}?${s}` : pathname;
  };

  const onSearch = (value: string) => {
    const p = new URLSearchParams(qs);
    if (value.trim()) p.set("query", value.trim());
    else p.delete("query");
    p.delete("page");
    const s = p.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  };

  const openSigned = async (item: DocumentWorkspaceItem, mode: "preview" | "download") => {
    try {
      const res = await apiFetch(`/api/documents/${item.id}/download?mode=${mode}`);
      if (res?.url) window.open(res.url, "_blank", "noopener,noreferrer");
    } catch {
      // Silent — the workspace remains usable; the user can retry.
    }
  };

  return (
    <DocumentWorkspaceView
      model={data}
      isLoading={isLoading}
      isError={isError}
      canUpload={user ? documentCapabilities(user.role).canUpload : false}
      hrefFor={hrefFor}
      resetHref={pathname}
      onSearch={onSearch}
      onPreview={(i) => openSigned(i, "preview")}
      onDownload={(i) => openSigned(i, "download")}
      uploadSlot={
        user && documentCapabilities(user.role).canUpload ? (
          <UploadDocumentDialog
            defaultMatterId={filters.matterId}
            onUploaded={() => queryClient.invalidateQueries({ queryKey: ["documents"] })}
          />
        ) : undefined
      }
    />
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading documents" />}>
      <DocumentsInner />
    </Suspense>
  );
}

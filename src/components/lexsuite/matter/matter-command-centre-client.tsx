"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { MatterCommandCentre } from "./matter-command-centre";
import { PageLoading } from "../loading";
import { EmptyState } from "../empty-state";
import { InlineAlert } from "../inline-alert";
import type { MatterCommandCentreViewModel } from "@/lib/matter-command-centre/types";

/**
 * Client wrapper for the Matter Command Centre (Milestone 2B). Fetches the
 * server-built view model and handles loading / safe not-found / error states.
 * A cross-firm or missing matter yields the API's safe 404 → a neutral
 * "not found" state, never revealing another firm's data.
 */
export function MatterCommandCentreClient({ matterId }: { matterId: string }) {
  const showPulse = useFeatureFlag("matter_pulse");
  const client360Enabled = useFeatureFlag("client_360");
  const documentWorkspaceEnabled = useFeatureFlag("document_workspace_v2");
  const { apiFetch } = useApi();

  const { data, isLoading, isError, error } = useQuery<MatterCommandCentreViewModel>({
    queryKey: ["matter-command-centre", matterId],
    queryFn: () => apiFetch(`/api/matters/${matterId}/command-centre`),
  });

  if (isLoading) return <PageLoading label="Loading matter" />;

  if (isError) {
    const notFound = (error as Error)?.message?.toLowerCase().includes("not found");
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        {notFound ? (
          <EmptyState
            icon={Briefcase}
            title="Matter not found"
            description="It may have moved, or you may not have access."
            action={
              <Link href="/matters" className="text-brand-700 hover:underline">
                Back to Matters
              </Link>
            }
          />
        ) : (
          <InlineAlert variant="danger" title="Unable to load this matter">
            Please try again shortly.
          </InlineAlert>
        )}
      </div>
    );
  }

  if (!data) return null;
  return (
    <MatterCommandCentre
      model={data}
      showPulse={showPulse}
      client360Enabled={client360Enabled}
      documentWorkspaceEnabled={documentWorkspaceEnabled}
    />
  );
}

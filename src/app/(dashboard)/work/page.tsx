"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { WorkQueueView } from "@/components/lexsuite/work-queue/work-queue-view";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";
import { parseWorkQueueFilters } from "@/lib/work-queue/filters";
import type { WorkQueueFilters, WorkQueueViewModel } from "@/lib/work-queue/types";

function WorkQueueInner() {
  const newShell = useFeatureFlag("new_app_shell");
  const workQueueV2 = useFeatureFlag("work_queue_v2");
  const enabled = newShell && workQueueV2;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { apiFetch } = useApi();

  const qs = searchParams.toString();
  const filters = parseWorkQueueFilters(new URLSearchParams(qs));

  const { data, isLoading, isError } = useQuery<WorkQueueViewModel>({
    queryKey: ["work-queue", qs],
    queryFn: () => apiFetch(`/api/work?${qs}`),
    enabled,
  });

  // Safe fallback when the flag is OFF — never a 404, never mock data.
  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState
          icon={ClipboardList}
          title="Work Queue is not enabled"
          description="This view is being rolled out. Your existing pages remain available."
        />
      </div>
    );
  }

  const hrefFor = (
    patch: Partial<Pick<WorkQueueFilters, "view" | "priority">>,
  ) => {
    const p = new URLSearchParams(qs);
    if (patch.view) p.set("view", patch.view);
    if ("priority" in patch) {
      if (patch.priority) p.set("priority", patch.priority);
      else p.delete("priority");
    }
    const s = p.toString();
    return s ? `${pathname}?${s}` : pathname;
  };

  const onSearch = (value: string) => {
    const p = new URLSearchParams(qs);
    if (value.trim()) p.set("search", value.trim());
    else p.delete("search");
    const s = p.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  };

  return (
    <WorkQueueView
      model={data}
      filters={filters}
      isLoading={isLoading}
      isError={isError}
      hrefFor={hrefFor}
      resetHref={pathname}
      onSearch={onSearch}
    />
  );
}

export default function WorkPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading work queue" />}>
      <WorkQueueInner />
    </Suspense>
  );
}

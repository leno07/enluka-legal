"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { ClientsListView } from "@/components/lexsuite/clients/clients-list-view";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";
import { parseClientFilters } from "@/lib/client-360/list";
import { hasMinRole } from "@/lib/roles";
import type { ClientListFilters, ClientListViewModel } from "@/lib/client-360/types";

function ClientsInner() {
  const newShell = useFeatureFlag("new_app_shell");
  const client360 = useFeatureFlag("client_360");
  const enabled = newShell && client360;

  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { apiFetch } = useApi();

  const qs = searchParams.toString();
  const filters = parseClientFilters(new URLSearchParams(qs));

  const { data, isLoading, isError } = useQuery<ClientListViewModel>({
    queryKey: ["clients", qs],
    queryFn: () => apiFetch(`/api/clients?${qs}`),
    enabled,
  });

  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState
          icon={Users}
          title="Clients is not enabled"
          description="This view is being rolled out. Your existing pages remain available."
        />
      </div>
    );
  }

  const hrefFor = (patch: Partial<Pick<ClientListFilters, "type" | "status">>) => {
    const p = new URLSearchParams(qs);
    if ("type" in patch) {
      if (patch.type) p.set("type", patch.type);
      else p.delete("type");
    }
    if (patch.status) p.set("status", patch.status);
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
    <ClientsListView
      model={data}
      filters={filters}
      isLoading={isLoading}
      isError={isError}
      canCreate={user ? hasMinRole(user.role, "SOLICITOR") : false}
      hrefFor={hrefFor}
      resetHref={pathname}
      onSearch={onSearch}
    />
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading clients" />}>
      <ClientsInner />
    </Suspense>
  );
}

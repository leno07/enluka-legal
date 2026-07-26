"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { ClientForm } from "@/components/lexsuite/clients/client-form";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { PageLoading } from "@/components/lexsuite/loading";
import { hasMinRole } from "@/lib/roles";

interface ContactDto {
  id: string;
  type: "PERSON" | "ORGANISATION";
  displayName: string;
  firstName?: string | null;
  lastName?: string | null;
  organisationName?: string | null;
  email?: string | null;
  phone?: string | null;
}

export default function EditClientPage({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = use(params);
  const newShell = useFeatureFlag("new_app_shell");
  const client360 = useFeatureFlag("client_360");
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const canManage = user ? hasMinRole(user.role, "SOLICITOR") : false;
  const enabled = newShell && client360 && canManage;

  const { data, isLoading } = useQuery<ContactDto>({
    queryKey: ["client-contact", clientId],
    queryFn: () => apiFetch(`/api/clients/${clientId}?view=contact`),
    enabled,
  });

  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState icon={Users} title="Not available" />
      </div>
    );
  }

  if (isLoading || !data) return <PageLoading label="Loading client" />;

  return (
    <ClientForm
      mode="edit"
      contactId={clientId}
      initial={{
        type: data.type,
        displayName: data.displayName,
        firstName: data.firstName ?? "",
        lastName: data.lastName ?? "",
        organisationName: data.organisationName ?? "",
        email: data.email ?? undefined,
        phone: data.phone ?? "",
      }}
    />
  );
}

"use client";

import { Users } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { ClientForm } from "@/components/lexsuite/clients/client-form";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { hasMinRole } from "@/lib/roles";

export default function NewClientPage() {
  const newShell = useFeatureFlag("new_app_shell");
  const client360 = useFeatureFlag("client_360");
  const { user } = useAuth();
  const canCreate = user ? hasMinRole(user.role, "SOLICITOR") : false;

  if (!newShell || !client360 || !canCreate) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState
          icon={Users}
          title="Not available"
          description="Creating clients requires the Client 360 feature and the right permission."
        />
      </div>
    );
  }

  return <ClientForm mode="create" />;
}

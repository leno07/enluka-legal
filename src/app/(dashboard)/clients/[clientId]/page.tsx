"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/providers/auth-provider";
import { useFeatureFlag } from "@/providers/feature-flags-provider";
import { Client360View } from "@/components/lexsuite/clients/client-360-view";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { PageLoading } from "@/components/lexsuite/loading";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { hasMinRole } from "@/lib/roles";
import type { Client360ViewModel } from "@/lib/client-360/types";

export default function Client360Page({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = use(params);
  const newShell = useFeatureFlag("new_app_shell");
  const client360 = useFeatureFlag("client_360");
  const enabled = newShell && client360;
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery<Client360ViewModel>({
    queryKey: ["client-360", clientId],
    queryFn: () => apiFetch(`/api/clients/${clientId}`),
    enabled,
  });

  const archive = useMutation({
    mutationFn: () => apiFetch(`/api/clients/${clientId}/archive`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["client-360", clientId] }),
  });

  if (!enabled) {
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        <EmptyState icon={Users} title="Clients is not enabled" />
      </div>
    );
  }

  if (isLoading) return <PageLoading label="Loading client" />;

  if (isError) {
    const notFound = (error as Error)?.message?.toLowerCase().includes("not found");
    return (
      <div className="mx-auto max-w-3xl p-[var(--space-page)]">
        {notFound ? (
          <EmptyState
            icon={Users}
            title="Client not found"
            description="It may have moved, or you may not have access."
            action={<Link href="/clients" className="text-brand-700 hover:underline">Back to Clients</Link>}
          />
        ) : (
          <InlineAlert variant="danger" title="Unable to load this client">Please try again shortly.</InlineAlert>
        )}
      </div>
    );
  }

  if (!data) return null;

  const canManage = user ? hasMinRole(user.role, "SOLICITOR") : false;

  const actions = canManage ? (
    <>
      <Button asChild variant="outline" size="sm">
        <Link href={`/clients/${clientId}/edit`}>Edit</Link>
      </Button>
      {!data.client.archived ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm">Archive</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive this client?</AlertDialogTitle>
              <AlertDialogDescription>
                The client will be hidden from active lists. Linked matters are not changed and the
                client can be found under the Archived filter.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => archive.mutate()} disabled={archive.isPending}>
                {archive.isPending ? "Archiving…" : "Archive client"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  ) : undefined;

  return <Client360View model={data} actions={actions} />;
}

import Link from "next/link";
import { Building2, User, ArrowRight } from "lucide-react";
import { StatusBadge } from "../status-badge";
import type { ClientListItem } from "@/lib/client-360/types";

/**
 * A single client row (Milestone 2C1). Responsive card; status via text + badge,
 * never colour alone. Long names/emails wrap safely.
 */
export function ClientCard({ client }: { client: ClientListItem }) {
  const Icon = client.type === "organisation" ? Building2 : User;
  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink break-words">{client.displayName}</span>
              {client.archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
              {client.requiringAttention > 0 ? (
                <StatusBadge tone="warning">
                  {client.requiringAttention} need attention
                </StatusBadge>
              ) : null}
            </div>
            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-ink">
              <div>
                <dt className="sr-only">Type</dt>
                <dd className="capitalize">{client.type}</dd>
              </div>
              {client.email ? (
                <div>
                  <dt className="sr-only">Email</dt>
                  <dd className="break-all">{client.email}</dd>
                </div>
              ) : null}
              {client.phone ? (
                <div>
                  <dt className="sr-only">Phone</dt>
                  <dd>{client.phone}</dd>
                </div>
              ) : null}
              <div>
                <dt className="sr-only">Active matters</dt>
                <dd>
                  {client.activeMatters} active{" "}
                  {client.activeMatters === 1 ? "matter" : "matters"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <Link
          href={`/clients/${client.id}`}
          aria-label={`Open Client 360 for ${client.displayName}`}
          className="inline-flex shrink-0 items-center gap-1 text-sm text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Open Client 360 <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </li>
  );
}

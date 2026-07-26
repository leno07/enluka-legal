import Link from "next/link";
import {
  ChevronLeft,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  History,
  ShieldAlert,
} from "lucide-react";
import { PageHeading } from "../page-heading";
import { SectionHeading } from "../section-heading";
import { StatusBadge } from "../status-badge";
import { EmptyState } from "../empty-state";
import type { Client360ViewModel } from "@/lib/client-360/types";

function Detail({
  icon: Icon,
  label,
  value,
  missing,
}: {
  icon: typeof Mail;
  label: string;
  value?: string;
  missing: string;
}) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-ink" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-muted-ink">{label}</dt>
        <dd className={value ? "break-words text-ink" : "text-muted-ink"}>
          {value ?? missing}
        </dd>
      </div>
    </div>
  );
}

export function Client360View({
  model,
  actions,
}: {
  model: Client360ViewModel;
  actions?: React.ReactNode;
}) {
  const c = model.client;
  const TypeIcon = c.type === "organisation" ? Building2 : User;
  const attention = model.matters.filter((m) => m.requiresAttention);
  const quality = model.contactQuality;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/clients" className="inline-flex items-center gap-1 text-muted-ink hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden /> Clients
        </Link>
      </nav>

      {/* Header */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <PageHeading
          eyebrow={c.type === "organisation" ? "Organisation" : "Person"}
          title={c.displayName}
          description={`${model.matterSummary.active} active ${model.matterSummary.active === 1 ? "matter" : "matters"} · ${model.matterSummary.total} total`}
          actions={actions}
        />
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-ink">
          <StatusBadge tone="info">
            <TypeIcon className="size-3" aria-hidden /> {c.type}
          </StatusBadge>
          {c.archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
          {model.matterSummary.requiringAttention > 0 ? (
            <StatusBadge tone="warning">
              {model.matterSummary.requiringAttention} requiring attention
            </StatusBadge>
          ) : null}
          <span>
            {model.matterSummary.documentCount} document
            {model.matterSummary.documentCount === 1 ? "" : "s"}
          </span>
          {model.matterSummary.documentsOnHold > 0 ? (
            <StatusBadge tone="danger">
              {model.matterSummary.documentsOnHold} on legal hold
            </StatusBadge>
          ) : null}
          <Link href="/documents" className="text-brand-700 hover:underline">
            Open Document Workspace
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        {/* Main */}
        <div className="space-y-6">
          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <SectionHeading title="Overview" />
            <dl className="grid gap-3 sm:grid-cols-3">
              <Detail icon={Mail} label="Email" value={c.email} missing="No email recorded" />
              <Detail icon={Phone} label="Telephone" value={c.phone} missing="No telephone number recorded" />
              <Detail icon={MapPin} label="Address" value={c.addressSummary} missing="No address recorded" />
            </dl>
          </section>

          {attention.length > 0 ? (
            <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <SectionHeading title="Matters requiring attention" />
              <ul className="space-y-2">
                {attention.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2 text-sm">
                    <Link href={`/matters/${m.id}`} className="min-w-0 break-words text-ink hover:underline">
                      {m.reference} — {m.title}
                    </Link>
                    <StatusBadge tone="warning">Attention</StatusBadge>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <Briefcase className="size-4 text-brand" aria-hidden />
              <SectionHeading title="Matters" />
            </div>
            {model.matters.length > 0 ? (
              <ul className="divide-y divide-line">
                {model.matters.map((m) => (
                  <li key={m.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <Link href={`/matters/${m.id}`} className="min-w-0 break-words text-sm text-ink hover:underline">
                      {m.reference} — {m.title}
                    </Link>
                    <div className="flex shrink-0 items-center gap-2 text-xs text-muted-ink">
                      <StatusBadge tone={m.status === "ARCHIVED" ? "neutral" : "info"}>
                        {m.status.replace("_", " ")}
                      </StatusBadge>
                      {m.responsibleUser ? <span>{m.responsibleUser}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Briefcase} title="No linked matters" description="Link this client from a matter to see it here." />
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <History className="size-4 text-brand" aria-hidden />
              <SectionHeading title="Recent activity" />
            </div>
            {model.recentActivity.length > 0 ? (
              <ul className="divide-y divide-line">
                {model.recentActivity.map((a) => (
                  <li key={a.id} className="flex items-baseline gap-3 py-2 text-sm">
                    <span className="w-24 shrink-0 text-xs text-muted-ink">
                      {new Date(a.occurredAt).toLocaleDateString("en-GB")}
                    </span>
                    {a.href ? (
                      <Link href={a.href} className="break-words text-ink hover:underline">{a.label}</Link>
                    ) : (
                      <span className="break-words text-ink">{a.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={History} title="No recent activity" />
            )}
          </section>
        </div>

        {/* Rail */}
        <aside className="space-y-6" aria-label="Client context">
          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <SectionHeading title="Contact details" />
            <dl className="space-y-3">
              <Detail icon={Mail} label="Email" value={c.email} missing="No email recorded" />
              <Detail icon={Phone} label="Telephone" value={c.phone} missing="No telephone number recorded" />
              <Detail icon={MapPin} label="Address" value={c.addressSummary} missing="No address recorded" />
            </dl>
          </section>

          <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldAlert className="size-4 text-warning" aria-hidden />
              <SectionHeading title="Data quality" />
            </div>
            <ul className="space-y-1.5 text-sm text-ink">
              {quality.missingEmail ? <li>Email address missing</li> : null}
              {quality.missingPhone ? <li>Telephone number missing</li> : null}
              {quality.missingAddress ? <li>Address missing</li> : null}
              {quality.unlinkedLegacyMatters > 0 ? (
                <li>
                  {quality.unlinkedLegacyMatters} matter(s) share this name but are not linked — review before linking
                </li>
              ) : null}
              {c.archived && model.matterSummary.active > 0 ? (
                <li>Archived client still has active matters</li>
              ) : null}
              {!quality.missingEmail && !quality.missingPhone && !quality.missingAddress && quality.unlinkedLegacyMatters === 0 ? (
                <li className="text-muted-ink">No data-quality issues.</li>
              ) : null}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

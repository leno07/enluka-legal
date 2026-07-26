import Link from "next/link";
import {
  ChevronLeft,
  ListTodo,
  History,
  FileText,
  CalendarClock,
  MessageSquare,
  Landmark,
  ShieldAlert,
  CheckSquare,
  Users,
} from "lucide-react";
import { PageHeading } from "../page-heading";
import { SectionHeading } from "../section-heading";
import { StatusBadge, type StatusTone } from "../status-badge";
import { EmptyState } from "../empty-state";
import { InlineAlert } from "../inline-alert";
import { MatterPulse } from "../matter-pulse";
import type {
  MatterCommandCentreViewModel,
  MatterActionVM,
} from "@/lib/matter-command-centre/types";

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof ListTodo;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="size-4 text-brand" aria-hidden />
        <SectionHeading title={title} description={description} />
      </div>
      {children}
    </section>
  );
}

function ActionList({ items }: { items: MatterActionVM[] }) {
  return (
    <ul className="space-y-2">
      {items.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2">
          <div className="min-w-0">
            <div className="text-sm text-ink break-words">{a.label}</div>
            {a.detail ? <div className="text-xs text-muted-ink">{a.detail}</div> : null}
          </div>
          <Link
            href={a.href}
            className="shrink-0 text-sm text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Open
          </Link>
        </li>
      ))}
    </ul>
  );
}

const statusTone: Record<string, StatusTone> = {
  ACTIVE: "success",
  ON_HOLD: "warning",
  CLOSED: "neutral",
  ARCHIVED: "neutral",
};

export function MatterCommandCentre({
  model,
  showPulse,
  client360Enabled,
  documentWorkspaceEnabled,
}: {
  model: MatterCommandCentreViewModel;
  showPulse: boolean;
  client360Enabled?: boolean;
  documentWorkspaceEnabled?: boolean;
}) {
  const h = model.header;
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-[var(--space-page)]">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/matters" className="inline-flex items-center gap-1 text-muted-ink hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden />
          Matters
        </Link>
      </nav>

      {/* Header */}
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
        <PageHeading
          eyebrow={h.reference}
          title={h.title}
          description={`${h.clientDisplayName}${h.court ? ` · ${h.court}` : ""}${h.caseNumber ? ` · ${h.caseNumber}` : ""}`}
          actions={
            <>
              <Link href={`/matters/${h.id}/directions`} className="rounded-[var(--radius-control)] border border-line px-3 py-1.5 text-sm text-ink hover:bg-paper">
                Directions
              </Link>
              <Link href={`/matters/${h.id}/documents`} className="rounded-[var(--radius-control)] border border-line px-3 py-1.5 text-sm text-ink hover:bg-paper">
                Documents
              </Link>
            </>
          }
        />
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-ink">
          <StatusBadge tone={statusTone[h.status] ?? "neutral"}>{h.status.replace("_", " ")}</StatusBadge>
          {h.archived ? <StatusBadge tone="neutral">Archived</StatusBadge> : null}
          <span>Client: {h.clientDisplayName}</span>
          {h.clientLinked && h.clientId && client360Enabled ? (
            <Link href={`/clients/${h.clientId}`} className="text-brand-700 hover:underline">
              View Client 360
            </Link>
          ) : !h.clientLinked ? (
            <span className="text-muted-ink">Client not linked</span>
          ) : null}
          <span>Owner: {h.responsibleOwner ?? "Unassigned"}</span>
          {h.judge ? <span>Judge: {h.judge}</span> : null}
          <span>Opened: {new Date(h.openedAt).toLocaleDateString("en-GB")}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        {/* Main column */}
        <div className="space-y-6">
          <Section icon={ListTodo} title="Today &amp; next actions">
            {model.nextActions.length ? (
              <ActionList items={model.nextActions} />
            ) : (
              <EmptyState icon={CheckSquare} title="Nothing needs action right now" />
            )}
          </Section>

          <Section icon={History} title="Recent chronology">
            {model.chronology.length ? (
              <ul className="divide-y divide-line">
                {model.chronology.map((c) => (
                  <li key={c.id} className="flex items-baseline gap-3 py-2 text-sm">
                    <span className="w-24 shrink-0 text-xs text-muted-ink">
                      {new Date(c.when).toLocaleDateString("en-GB")}
                    </span>
                    <Link href={c.href} className="text-ink hover:underline break-words">
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={History} title="No recent activity on this matter" />
            )}
          </Section>

          <Section icon={CalendarClock} title="Directions &amp; key dates">
            {model.directions.length === 0 && model.keyDates.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No directions or key dates yet" />
            ) : (
              <div className="space-y-3">
                {model.directions.slice(0, 6).map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words text-ink">{d.title}</span>
                    <span className="shrink-0 text-muted-ink">{d.dueLabel ?? d.status}</span>
                  </div>
                ))}
                {model.keyDates.slice(0, 6).map((k) => (
                  <div key={k.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words text-ink">{k.title}</span>
                    <StatusBadge tone={k.confirmed ? "success" : "warning"}>
                      {k.confirmed ? "Confirmed" : k.dueLabel}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section icon={FileText} title="Documents &amp; bundles">
            {model.documents.length === 0 && model.bundles.length === 0 ? (
              <EmptyState icon={FileText} title="No documents or bundles yet" />
            ) : (
              <div className="space-y-2 text-sm">
                {model.documents.slice(0, 5).map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {documentWorkspaceEnabled ? (
                        <Link href={`/documents/${d.id}`} className="min-w-0 break-all text-ink hover:underline">
                          {d.fileName}
                        </Link>
                      ) : (
                        <span className="min-w-0 break-all text-ink">{d.fileName}</span>
                      )}
                      {d.currentVersion ? (
                        <span className="shrink-0 text-xs text-muted-ink">v{d.currentVersion}</span>
                      ) : null}
                      {d.onLegalHold ? <StatusBadge tone="danger">Hold</StatusBadge> : null}
                    </div>
                    <span className="shrink-0 text-xs text-muted-ink">{d.category}</span>
                  </div>
                ))}
                {model.bundles.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 break-words text-ink">{b.title}</span>
                    <StatusBadge tone={b.failed ? "danger" : "neutral"}>
                      {b.failed ? "Generation failed" : b.status}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
            {(model.documentLifecycle.legalHoldCount > 0 ||
              model.documentLifecycle.activeShareCount > 0 ||
              model.documentLifecycle.retentionReviewCount > 0) ? (
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Document lifecycle signals">
                {model.documentLifecycle.legalHoldCount > 0 ? (
                  <StatusBadge tone="danger">
                    {model.documentLifecycle.legalHoldCount} on legal hold
                  </StatusBadge>
                ) : null}
                {model.documentLifecycle.retentionReviewCount > 0 ? (
                  <StatusBadge tone="warning">
                    {model.documentLifecycle.retentionReviewCount} retention review(s) due
                  </StatusBadge>
                ) : null}
                {model.documentLifecycle.activeShareCount > 0 ? (
                  <StatusBadge tone="info">
                    {model.documentLifecycle.activeShareCount} active share(s)
                  </StatusBadge>
                ) : null}
              </div>
            ) : null}
            {documentWorkspaceEnabled ? (
              <Link
                href={`/documents?matterId=${h.id}`}
                className="mt-3 inline-block text-sm text-brand-700 hover:underline"
              >
                View all in Document Workspace
              </Link>
            ) : null}
          </Section>

          <Section icon={MessageSquare} title="Communications">
            <InlineAlert variant="info">
              Communications and client messaging arrive in a later milestone.
            </InlineAlert>
          </Section>

          <Section icon={Landmark} title="Financial position">
            {model.canViewFinancials ? (
              <InlineAlert variant="info">
                Time &amp; Money (WIP, billing) is not yet available for this matter.
              </InlineAlert>
            ) : (
              <p className="text-sm text-muted-ink">Restricted — you do not have financial access.</p>
            )}
          </Section>
        </div>

        {/* Contextual rail */}
        <aside className="space-y-6" aria-label="Matter context">
          {showPulse ? (
            <MatterPulse
              urgency={model.pulse.urgency}
              nextDeadline={model.pulse.nextDeadline}
              openTasks={model.pulse.openTasks}
              clientSentiment={model.pulse.clientSentiment}
              wipPounds={model.pulse.wipPounds}
              canViewFinancials={model.pulse.canViewFinancials}
              unresolvedApprovals={model.pulse.unresolvedApprovals}
              riskFlags={model.pulse.riskFlags}
            />
          ) : null}

          <Section icon={ShieldAlert} title="Risks &amp; exceptions">
            {model.risks.length ? (
              <ActionList items={model.risks} />
            ) : (
              <p className="text-sm text-muted-ink">No open risks.</p>
            )}
          </Section>

          <Section icon={CheckSquare} title="Approvals">
            <p className="text-sm text-ink">
              {model.pulse.unresolvedApprovals} awaiting approval
            </p>
          </Section>

          <Section icon={Users} title="Responsible team">
            <p className="text-sm text-ink">{h.responsibleOwner ?? "No owner assigned"}</p>
          </Section>
        </aside>
      </div>
    </div>
  );
}

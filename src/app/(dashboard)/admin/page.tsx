"use client";

import Link from "next/link";
import { Building2, Users, ScrollText, ShieldAlert, ChevronRight } from "lucide-react";
import { PageHeading } from "@/components/lexsuite/page-heading";

/**
 * Control Centre hub (fixes the /admin 404). Links to the firm, members, audit and
 * escalation sub-sections. UI visibility is ADMIN/COLP (nav filter); every linked
 * API still enforces RBAC server-side.
 */
const sections = [
  { href: "/admin/firm", icon: Building2, title: "Firm profile", body: "Name, SRA number, contact and branding details." },
  { href: "/admin/firm", icon: Users, title: "Users & roles", body: "Manage team members, roles and supervisors." },
  { href: "/admin/audit-log", icon: ScrollText, title: "Audit trail", body: "Immutable history of material actions across the firm." },
  { href: "/admin/escalation-policies", icon: ShieldAlert, title: "Escalation policies", body: "Deadline escalation tiers and notification routing." },
];

export default function ControlCentrePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-[var(--space-page)]">
      <PageHeading
        eyebrow="Control Centre"
        title="Firm administration"
        description="Configure your firm, manage users and review the audit trail."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.title}
              href={s.href}
              className="group flex items-start gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <div className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-brand/10 text-brand">
                <Icon className="size-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-medium text-ink">{s.title}</h2>
                  <ChevronRight className="size-4 text-muted-ink transition-transform group-hover:translate-x-0.5" aria-hidden />
                </div>
                <p className="mt-1 text-sm text-muted-ink">{s.body}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

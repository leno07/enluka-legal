"use client";

import { Rss } from "lucide-react";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { SectionHeading } from "@/components/lexsuite/section-heading";
import { ProviderStatusBadge, SourceLabelBadge } from "@/components/lexsuite/research/research-status";

/**
 * Current Awareness (Milestone 3Q-R2A, s.9). The page shell and safe states only.
 * No live current-awareness provider is connected, so no live legal updates are
 * shown, and nothing is scraped. Any demonstration content is explicitly labelled.
 */
const CONFIGURED_SOURCES = [
  { name: "Find Case Law updates", status: "CONFIGURATION_REQUIRED", label: "FIXTURE" },
  { name: "Legislation.gov.uk feed", status: "CONFIGURATION_REQUIRED", label: "FIXTURE" },
];

export default function CurrentAwarenessPage() {
  return (
    <div className="space-y-4">
      <SectionHeading title="Current awareness" description="Monitor legal developments relevant to your practice areas." />
      <InlineAlert variant="warning" title="No live current-awareness provider is connected.">
        Current-awareness sources are not yet configured. Nothing here is a live legal update, and no external website is scraped. Configured sources are shown for planning only.
      </InlineAlert>

      <section aria-label="Configured sources">
        <SectionHeading title="Configured sources" />
        <ul className="space-y-2">
          {CONFIGURED_SOURCES.map((s) => (
            <li key={s.name} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3">
              <span className="text-sm text-ink">{s.name}</span>
              <span className="flex items-center gap-2"><SourceLabelBadge label={s.label} /><ProviderStatusBadge status={s.status} /></span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Monitoring topics">
        <SectionHeading title="Saved monitoring topics" />
        <EmptyState icon={Rss} title="No monitoring topics yet" description="Once a live current-awareness provider is approved and configured, you can save topics to monitor here." />
      </section>
    </div>
  );
}

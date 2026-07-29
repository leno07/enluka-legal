import { ExternalLink, BookmarkPlus } from "lucide-react";
import { FullTextBadge, CitationTreatmentBadge, SourceLabelBadge } from "./research-status";

/**
 * A single legal authority from a search result (Milestone 3Q-R2A). Shows the
 * required metadata — title, citation, court, jurisdiction, date, provider, source
 * type, full-text and citation-treatment states — with an accessible source link
 * and a save action. There is NO relevance/confidence percentage and NO "good law"
 * badge; source labels never present fixtures as live.
 */
export interface AuthorityCardData {
  authorityId: string;
  title: string;
  neutralCitation: string | null;
  court: string | null;
  jurisdiction: string | null;
  decisionDate: string | null;
  providerKey: string;
  providerDisplayName: string;
  fullTextAccess: string;
  citationTreatment?: string;
  sourceUrl: string | null;
  sourceLabel?: string;
  saved?: boolean;
}

export function AuthorityCard({
  authority,
  onSave,
}: {
  authority: AuthorityCardData;
  onSave?: (authorityId: string) => void;
}) {
  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-base text-ink">{authority.title}</h3>
          <p className="mt-0.5 text-sm text-muted-ink">
            {authority.neutralCitation ?? "No neutral citation"}
            {authority.court ? ` · ${authority.court}` : ""}
            {authority.decisionDate ? ` · ${authority.decisionDate}` : ""}
          </p>
        </div>
        <span className="text-xs text-muted-ink">{authority.providerDisplayName}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {authority.jurisdiction ? <span className="text-xs text-muted-ink">{authority.jurisdiction}</span> : null}
        {authority.sourceLabel ? <SourceLabelBadge label={authority.sourceLabel} /> : null}
        <FullTextBadge state={authority.fullTextAccess} />
        {authority.citationTreatment ? <CitationTreatmentBadge state={authority.citationTreatment} /> : null}
        {authority.saved ? <span className="text-xs font-medium text-brand-700">Saved to matter</span> : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
        {authority.sourceUrl ? (
          <a
            href={authority.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 text-sm text-brand-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ExternalLink className="size-4" aria-hidden />
            Open {authority.title} at source
          </a>
        ) : (
          <span className="text-sm text-muted-ink">No source link</span>
        )}
        {onSave ? (
          <button
            type="button"
            onClick={() => onSave(authority.authorityId)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-line px-2.5 py-1 text-sm text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <BookmarkPlus className="size-4" aria-hidden />
            Save to matter
          </button>
        ) : null}
      </div>
    </article>
  );
}

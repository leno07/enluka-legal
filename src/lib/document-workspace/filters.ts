import type { DocumentWorkspaceFilters } from "./types";

const CATEGORIES = new Set([
  "COURT_ORDER", "WITNESS_STATEMENT", "EXPERT_REPORT", "SKELETON_ARGUMENT",
  "CORRESPONDENCE", "EVIDENCE", "PLEADING", "APPLICATION", "OTHER",
]);

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const MAX_SEARCH = 100;

/**
 * Parse + validate Document Workspace filters from URL params (Milestone 2C2A).
 * `firmId` is NEVER read here — tenant scope comes only from the authenticated
 * context. Unknown values fall back to safe defaults; search is length-capped.
 */
export function parseDocumentFilters(params: URLSearchParams): DocumentWorkspaceFilters {
  const query = params.get("query");
  const matterId = params.get("matterId");
  const documentType = params.get("type");
  const pageRaw = Number(params.get("page"));
  const sizeRaw = Number(params.get("pageSize"));

  return {
    query:
      query && query.trim().length > 0 && query.length <= MAX_SEARCH
        ? query.trim()
        : undefined,
    matterId: matterId && matterId.trim().length > 0 ? matterId.trim() : undefined,
    documentType:
      documentType && CATEGORIES.has(documentType) ? documentType : undefined,
    page: Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1,
    pageSize:
      Number.isFinite(sizeRaw) && sizeRaw > 0
        ? Math.min(Math.floor(sizeRaw), MAX_PAGE_SIZE)
        : DEFAULT_PAGE_SIZE,
  };
}

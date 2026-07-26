import {
  WORK_VIEWS,
  WORK_PRIORITIES,
  type WorkQueueFilters,
  type WorkView,
  type WorkPriority,
} from "./types";
import { MAX_WORK_ITEMS } from "./build";

const DEFAULT_LIMIT = 50;
const MAX_SEARCH_LEN = 100;

/**
 * Parse and validate Work Queue filters from URL search params (Milestone 2B).
 * Unknown values fall back to safe defaults. `firmId` is NEVER read here — tenant
 * scope comes only from the authenticated TenantContext.
 */
export function parseWorkQueueFilters(params: URLSearchParams): WorkQueueFilters {
  const view = params.get("view");
  const priority = params.get("priority");
  const search = params.get("search");
  const limitRaw = Number(params.get("limit"));

  return {
    view: (WORK_VIEWS as string[]).includes(view ?? "")
      ? (view as WorkView)
      : "my-work",
    priority: (WORK_PRIORITIES as string[]).includes(priority ?? "")
      ? (priority as WorkPriority)
      : undefined,
    search:
      search && search.trim().length > 0 && search.length <= MAX_SEARCH_LEN
        ? search.trim()
        : undefined,
    limit:
      Number.isFinite(limitRaw) && limitRaw > 0
        ? Math.min(Math.floor(limitRaw), MAX_WORK_ITEMS)
        : DEFAULT_LIMIT,
  };
}

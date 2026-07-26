import type { Prisma, PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import type {
  ClientListFilters,
  ClientListItem,
  ClientListViewModel,
  ContactKind,
} from "./types";

/**
 * Clients list view model (Milestone 2C1). Firm-scoped, filtered server-side,
 * bounded, and free of N+1: per-contact matter counts / attention / last-activity
 * are computed with grouped/aggregate queries.
 */
export interface ClientListDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const MAX_SEARCH = 100;

export function parseClientFilters(params: URLSearchParams): ClientListFilters {
  const search = params.get("search");
  const type = params.get("type");
  const status = params.get("status");
  const limitRaw = Number(params.get("limit"));
  return {
    search:
      search && search.trim().length > 0 && search.length <= MAX_SEARCH
        ? search.trim()
        : undefined,
    type: type === "person" || type === "organisation" ? (type as ContactKind) : undefined,
    status: status === "archived" || status === "all" ? status : "active",
    limit:
      Number.isFinite(limitRaw) && limitRaw > 0
        ? Math.min(Math.floor(limitRaw), MAX_LIMIT)
        : DEFAULT_LIMIT,
  };
}

const kind = (t: string): ContactKind =>
  t === "ORGANISATION" ? "organisation" : "person";

export async function buildClientList(
  deps: ClientListDeps,
  filters: ClientListFilters,
): Promise<ClientListViewModel> {
  const now = deps.now?.() ?? new Date();
  const { db, ctx } = deps;
  const firmId = ctx.firmId;

  const where: Prisma.ContactWhereInput = { firmId };
  if (filters.type) where.type = filters.type === "organisation" ? "ORGANISATION" : "PERSON";
  if (filters.status === "active") where.archivedAt = null;
  else if (filters.status === "archived") where.archivedAt = { not: null };
  if (filters.search) {
    where.OR = [
      { displayName: { contains: filters.search, mode: "insensitive" } },
      { email: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  const [contacts, total] = await Promise.all([
    db.contact.findMany({
      where,
      select: {
        id: true,
        type: true,
        displayName: true,
        email: true,
        phone: true,
        archivedAt: true,
      },
      orderBy: { displayName: "asc" },
      take: filters.limit,
    }),
    db.contact.count({ where }),
  ]);

  const ids = contacts.map((c) => c.id);
  if (ids.length === 0) {
    return { items: [], total, truncated: total > 0 };
  }

  const [activeByClient, lastByClient, attentionMatters] = await Promise.all([
    db.matter.groupBy({
      by: ["clientId"],
      where: { firmId, clientId: { in: ids }, status: "ACTIVE" },
      _count: { _all: true },
    }),
    db.matter.groupBy({
      by: ["clientId"],
      where: { firmId, clientId: { in: ids } },
      _max: { updatedAt: true },
    }),
    db.matter.findMany({
      where: {
        firmId,
        clientId: { in: ids },
        OR: [
          { bundles: { some: { status: "FAILED" } } },
          { keyDates: { some: { completedAt: null, dueDate: { lt: now } } } },
        ],
      },
      select: { clientId: true },
      take: 500,
    }),
  ]);

  const activeMap = new Map(activeByClient.map((r) => [r.clientId, r._count._all]));
  const lastMap = new Map(lastByClient.map((r) => [r.clientId, r._max.updatedAt]));
  const attentionMap = new Map<string, number>();
  for (const m of attentionMatters) {
    if (!m.clientId) continue;
    attentionMap.set(m.clientId, (attentionMap.get(m.clientId) ?? 0) + 1);
  }

  const items: ClientListItem[] = contacts.map((c) => ({
    id: c.id,
    type: kind(c.type),
    displayName: c.displayName,
    email: c.email ?? undefined,
    phone: c.phone ?? undefined,
    activeMatters: activeMap.get(c.id) ?? 0,
    requiringAttention: attentionMap.get(c.id) ?? 0,
    lastActivity: lastMap.get(c.id)?.toISOString(),
    archived: c.archivedAt != null,
  }));

  return { items, total, truncated: total > items.length };
}

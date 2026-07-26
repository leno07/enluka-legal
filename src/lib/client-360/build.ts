import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import type {
  Client360ViewModel,
  Client360Matter,
  Client360Activity,
  ContactKind,
} from "./types";

/**
 * Client 360 server-side view model (Milestone 2C1). Always firm-scoped via the
 * trusted TenantContext. A cross-firm/missing contact returns `null` → safe 404.
 * Attention and activity are computed with bounded set queries (no per-matter
 * N+1). No raw audit payloads, no consent/AML/sentiment inference.
 */
export interface Client360Deps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

const MATTER_LIMIT = 50;
const ACTIVITY_LIMIT = 15;
const SOURCE_LIMIT = 200;

function addressSummary(address: unknown): string | undefined {
  if (!address || typeof address !== "object") return undefined;
  const values = Object.values(address as Record<string, unknown>)
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  return values.length ? values.join(", ") : undefined;
}

const kind = (t: string): ContactKind =>
  t === "ORGANISATION" ? "organisation" : "person";

export async function buildClient360(
  deps: Client360Deps,
  contactId: string,
): Promise<Client360ViewModel | null> {
  const now = deps.now?.() ?? new Date();
  const { db, ctx } = deps;
  const firmId = ctx.firmId;

  const contact = await db.contact.findFirst({
    where: { id: contactId, firmId },
    select: {
      id: true,
      type: true,
      displayName: true,
      email: true,
      phone: true,
      address: true,
      archivedAt: true,
    },
  });
  if (!contact) return null;

  const [
    matters,
    total,
    active,
    archived,
    attentionBundles,
    attentionKeyDates,
    unlinkedLegacyMatters,
    documentCount,
    documentsOnHold,
    recentDirections,
    recentDocuments,
    recentBundles,
  ] = await Promise.all([
    db.matter.findMany({
      where: { clientId: contactId, firmId },
      select: {
        id: true,
        reference: true,
        title: true,
        status: true,
        updatedAt: true,
        owner: { select: { firstName: true, lastName: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: MATTER_LIMIT,
    }),
    db.matter.count({ where: { clientId: contactId, firmId } }),
    db.matter.count({ where: { clientId: contactId, firmId, status: "ACTIVE" } }),
    db.matter.count({ where: { clientId: contactId, firmId, status: "ARCHIVED" } }),
    db.bundle.findMany({
      where: { status: "FAILED", matter: { clientId: contactId, firmId } },
      select: { matterId: true },
      take: SOURCE_LIMIT,
    }),
    db.keyDate.findMany({
      where: { completedAt: null, dueDate: { lt: now }, matter: { clientId: contactId, firmId } },
      select: { matterId: true },
      take: SOURCE_LIMIT,
    }),
    // Same-named, unlinked matters — a factual review hint, NOT an auto-merge.
    db.matter.count({
      where: { firmId, clientId: null, clientName: contact.displayName },
    }),
    // Documents across the client's matters (count only — Client 360 does not
    // list documents, since per-matter authorisation is not yet enforced).
    db.document.count({ where: { matter: { clientId: contactId, firmId } } }),
    // Documents under active legal hold across the client's matters (count only).
    db.documentRetention.count({
      where: { firmId, legalHold: true, document: { matter: { clientId: contactId, firmId } } },
    }),
    db.direction.findMany({
      where: { matter: { clientId: contactId, firmId } },
      select: { id: true, title: true, createdAt: true, matterId: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.document.findMany({
      where: { matter: { clientId: contactId, firmId } },
      select: { id: true, fileName: true, createdAt: true, matterId: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.bundle.findMany({
      where: { matter: { clientId: contactId, firmId } },
      select: { id: true, title: true, status: true, updatedAt: true, matterId: true },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
  ]);

  const attentionSet = new Set<string>([
    ...attentionBundles.map((b) => b.matterId),
    ...attentionKeyDates.map((k) => k.matterId),
  ]);

  const mattersVM: Client360Matter[] = matters.map((m) => ({
    id: m.id,
    reference: m.reference,
    title: m.title,
    status: m.status,
    responsibleUser: m.owner
      ? `${m.owner.firstName} ${m.owner.lastName}`.trim()
      : undefined,
    lastActivity: m.updatedAt.toISOString(),
    requiresAttention: attentionSet.has(m.id),
  }));

  const activity: Client360Activity[] = [
    ...recentDirections.map((d) => ({
      id: `dir-${d.id}`,
      type: "direction",
      label: `Direction: ${d.title}`,
      occurredAt: d.createdAt.toISOString(),
      matterId: d.matterId,
      href: `/matters/${d.matterId}/directions`,
    })),
    ...recentDocuments.map((d) => ({
      id: `doc-${d.id}`,
      type: "document",
      label: `Document: ${d.fileName}`,
      occurredAt: d.createdAt.toISOString(),
      matterId: d.matterId,
      href: `/matters/${d.matterId}/documents`,
    })),
    ...recentBundles.map((b) => ({
      id: `bun-${b.id}`,
      type: "bundle",
      label: `Bundle ${b.status.toLowerCase()}: ${b.title}`,
      occurredAt: b.updatedAt.toISOString(),
      matterId: b.matterId,
      href: `/matters/${b.matterId}/bundles`,
    })),
  ]
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, ACTIVITY_LIMIT);

  return {
    client: {
      id: contact.id,
      type: kind(contact.type),
      displayName: contact.displayName,
      email: contact.email ?? undefined,
      phone: contact.phone ?? undefined,
      addressSummary: addressSummary(contact.address),
      archived: contact.archivedAt != null,
    },
    matterSummary: {
      total,
      active,
      archived,
      requiringAttention: attentionSet.size,
      documentCount,
      documentsOnHold,
    },
    matters: mattersVM,
    recentActivity: activity,
    contactQuality: {
      missingEmail: !contact.email,
      missingPhone: !contact.phone,
      missingAddress: !addressSummary(contact.address),
      unlinkedLegacyMatters,
    },
  };
}

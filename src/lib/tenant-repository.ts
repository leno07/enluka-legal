import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import type { TenantContext } from "./tenant-context";

/**
 * Tenant repository boundary (Milestone 1B, Part D).
 *
 * A small, EXPLICIT set of firm-scoped operations for high-risk models. This is
 * deliberately NOT a broad automatic Prisma extension over every model — each
 * method encodes the correct scoping style for its model:
 *
 *   - Direct-firm models (Matter): filter/stamp `firmId` directly.
 *   - Parent-scoped children (Document, KeyDate): filter through
 *     `matter: { firmId }`, and verify the parent matter belongs to the firm
 *     before attaching a new child (prevents cross-firm `connect`).
 *
 * Mutations use `updateMany`/`deleteMany` with a combined id + firm filter so the
 * write itself is firm-scoped and never relies on a preceding find-check. Every
 * method requires a TenantContext; a client-submitted `firmId` is stripped and
 * the authenticated `firmId` is applied.
 *
 * SECURITY: this boundary is always on. It is never gated by a feature flag.
 */
/** Explicit contact projection — never returns unshaped raw rows. */
const CONTACT_SELECT = {
  id: true,
  type: true,
  displayName: true,
  firstName: true,
  lastName: true,
  organisationName: true,
  email: true,
  phone: true,
  address: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ContactSelect;

export class TenantRepository {
  constructor(
    private readonly ctx: TenantContext,
    private readonly db: PrismaClient = prisma,
  ) {}

  private get firmId(): string {
    return this.ctx.firmId;
  }

  // ---- Matter: direct-firm scoping ---------------------------------------

  readonly matters = {
    findById: (id: string) =>
      this.db.matter.findFirst({ where: { id, firmId: this.firmId } }),

    findMany: (args?: { where?: Prisma.MatterWhereInput }) =>
      this.db.matter.findMany({
        where: { ...(args?.where ?? {}), firmId: this.firmId },
      }),

    /** Strips any incoming firmId and stamps the authenticated one. */
    create: (data: Omit<Prisma.MatterUncheckedCreateInput, "firmId">) =>
      this.db.matter.create({ data: { ...data, firmId: this.firmId } }),

    /** Firm-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.MatterUncheckedUpdateInput, "firmId">,
    ) =>
      this.db.matter.updateMany({
        where: { id, firmId: this.firmId },
        data,
      }),

    /** Firm-scoped delete; returns the affected-row count (0 => not owned). */
    deleteById: (id: string) =>
      this.db.matter.deleteMany({ where: { id, firmId: this.firmId } }),
  };

  // ---- Document: scoped through parent Matter -----------------------------

  readonly documents = {
    findById: (id: string) =>
      this.db.document.findFirst({
        where: { id, matter: { firmId: this.firmId } },
      }),

    findManyByMatter: (matterId: string) =>
      this.db.document.findMany({
        where: { matterId, matter: { firmId: this.firmId } },
      }),

    /** Verifies the parent matter belongs to the firm before creating. */
    createForMatter: async (data: Prisma.DocumentUncheckedCreateInput) => {
      await this.assertMatterInFirm(data.matterId);
      return this.db.document.create({ data });
    },

    /** Firm-scoped metadata update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.DocumentUncheckedUpdateInput, "matterId" | "storageKey" | "bucket" | "hash" | "uploadedBy">,
    ) =>
      this.db.document.updateMany({
        where: { id, matter: { firmId: this.firmId } },
        data,
      }),

    /** Firm-scoped delete; returns the affected-row count (0 => not owned). */
    deleteById: (id: string) =>
      this.db.document.deleteMany({
        where: { id, matter: { firmId: this.firmId } },
      }),
  };

  // ---- KeyDate: scoped through parent Matter ------------------------------

  readonly keyDates = {
    findById: (id: string) =>
      this.db.keyDate.findFirst({
        where: { id, matter: { firmId: this.firmId } },
      }),

    createForMatter: async (data: Prisma.KeyDateUncheckedCreateInput) => {
      await this.assertMatterInFirm(data.matterId);
      return this.db.keyDate.create({ data });
    },

    /** Firm-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.KeyDateUncheckedUpdateInput, "matterId">,
    ) =>
      this.db.keyDate.updateMany({
        where: { id, matter: { firmId: this.firmId } },
        data,
      }),

    /** Firm-scoped delete; returns the affected-row count (0 => not owned). */
    deleteById: (id: string) =>
      this.db.keyDate.deleteMany({
        where: { id, matter: { firmId: this.firmId } },
      }),
  };

  // ---- Direction: scoped through parent Matter ----------------------------

  readonly directions = {
    findById: (id: string) =>
      this.db.direction.findFirst({
        where: { id, matter: { firmId: this.firmId } },
      }),

    /** Firm-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.DirectionUncheckedUpdateInput, "matterId">,
    ) =>
      this.db.direction.updateMany({
        where: { id, matter: { firmId: this.firmId } },
        data,
      }),
  };

  // ---- Bundle: scoped through parent Matter (used by the async slice) ------

  readonly bundles = {
    findById: (id: string) =>
      this.db.bundle.findFirst({
        where: { id, matter: { firmId: this.firmId } },
      }),

    /** Firm-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.BundleUncheckedUpdateInput, "matterId">,
    ) =>
      this.db.bundle.updateMany({
        where: { id, matter: { firmId: this.firmId } },
        data,
      }),
  };

  // ---- Notification: scoped by owning user (no firm_id column) -------------

  readonly notifications = {
    findById: (id: string) =>
      this.db.notification.findFirst({
        where: { id, userId: this.ctx.userId },
      }),

    /** User-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (id: string, data: Prisma.NotificationUncheckedUpdateInput) =>
      this.db.notification.updateMany({
        where: { id, userId: this.ctx.userId },
        data,
      }),
  };

  // ---- Contact: direct-firm scoping (Milestone 2C1) -----------------------

  readonly contacts = {
    findMany: (args?: {
      where?: Prisma.ContactWhereInput;
      orderBy?: Prisma.ContactOrderByWithRelationInput;
      take?: number;
      skip?: number;
    }) =>
      this.db.contact.findMany({
        where: { ...(args?.where ?? {}), firmId: this.firmId },
        select: CONTACT_SELECT,
        orderBy: args?.orderBy ?? { displayName: "asc" },
        take: args?.take,
        skip: args?.skip,
      }),

    count: (where?: Prisma.ContactWhereInput) =>
      this.db.contact.count({ where: { ...(where ?? {}), firmId: this.firmId } }),

    findById: (id: string) =>
      this.db.contact.findFirst({
        where: { id, firmId: this.firmId },
        select: CONTACT_SELECT,
      }),

    /** Strips any incoming firmId and stamps the authenticated one. */
    create: (data: Omit<Prisma.ContactUncheckedCreateInput, "firmId">) =>
      this.db.contact.create({
        data: { ...data, firmId: this.firmId },
        select: CONTACT_SELECT,
      }),

    /** Firm-scoped update; returns the affected-row count (0 => not owned). */
    updateById: (
      id: string,
      data: Omit<Prisma.ContactUncheckedUpdateInput, "firmId">,
    ) =>
      this.db.contact.updateMany({
        where: { id, firmId: this.firmId },
        data,
      }),

    /** Firm-scoped archive (soft) via `archivedAt`. */
    archiveById: (id: string, at: Date) =>
      this.db.contact.updateMany({
        where: { id, firmId: this.firmId },
        data: { archivedAt: at },
      }),

    /** Matters linked to a contact, firm-scoped. */
    listMatters: (contactId: string) =>
      this.db.matter.findMany({
        where: { clientId: contactId, firmId: this.firmId },
        select: {
          id: true,
          reference: true,
          title: true,
          status: true,
          clientName: true,
          createdAt: true,
          updatedAt: true,
          owner: { select: { firstName: true, lastName: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
  };

  /**
   * Link a matter to a contact — only when BOTH belong to the authenticated
   * firm. A cross-firm contact yields no link; the matter update is itself
   * firm-scoped, so a cross-firm matter matches nothing. Returns affected count.
   */
  async linkMatterToContact(
    matterId: string,
    contactId: string,
  ): Promise<{ count: number }> {
    const contact = await this.db.contact.findFirst({
      where: { id: contactId, firmId: this.firmId },
      select: { id: true },
    });
    if (!contact) return { count: 0 };
    return this.db.matter.updateMany({
      where: { id: matterId, firmId: this.firmId },
      data: { clientId: contactId },
    });
  }

  // ---- internal -----------------------------------------------------------

  /** Throws if the matter is not owned by the authenticated firm. */
  private async assertMatterInFirm(matterId: string): Promise<void> {
    const matter = await this.db.matter.findFirst({
      where: { id: matterId, firmId: this.firmId },
      select: { id: true },
    });
    if (!matter) {
      throw new TenantScopeError(
        `Matter ${matterId} is not accessible for firm ${this.firmId}`,
      );
    }
  }
}

export class TenantScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantScopeError";
  }
}

/** Convenience factory. */
export function tenantRepository(
  ctx: TenantContext,
  db: PrismaClient = prisma,
): TenantRepository {
  return new TenantRepository(ctx, db);
}

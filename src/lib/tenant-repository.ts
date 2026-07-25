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

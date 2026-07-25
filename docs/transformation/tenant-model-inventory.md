# Tenant-Owned Model Inventory

_Milestone 1B, Part B. Classifies every model in `prisma/schema.prisma` (17 models) so tenant
enforcement is applied deliberately, per model, without a schema change in this milestone._

## Classification key
1. **Tenant-owned** — has a direct `firm_id`; the firm is the owner.
2. **Global/platform** — not owned by a single firm (the tenant root itself, or shared infra).
3. **Join/child (parent-scoped)** — no `firm_id`; scoped through a parent (usually `Matter`).
4. **Auth/session infra** — identity/session records, scoped by user/token, not by firm.
5. **Ambiguous — explicit decision required** — document and **fail closed** in new code.

## Inventory

| Model | Class | Tenant path | Key indexes / uniques | Current query protection | Required repository rule | Schema change needed? | Enforceable in 1B w/o schema change? |
|---|---|---|---|---|---|---|---|
| **Firm** | Global (2) | own `id` (tenant root) | pk `id` | Route checks `user.firmId === params.firmId` | Not firm-filtered; restrict to caller's own firm | No | N/A (global) |
| **User** | Tenant-owned (1) + Auth (4) | `firm_id` | `firmId`, `email` (unique), `supervisorId` | Member routes filter `firmId`; login/register/me look up by **globally-unique email**/id | Firm-scope member management; auth lookups are identity-by-email (document) | No | Partial — member mgmt yes; auth flows are identity lookups |
| **RefreshToken** | Auth/session (4) | via `userId` (cascade) | `token` (unique), `userId` | Scoped by `token`/`userId` | Not firm-scoped (session infra) | No | N/A |
| **Matter** | Tenant-owned (1) | `firm_id` | `firmId`, `ownerId`, `status`; unique `[firmId, reference]` | Direct `firmId` in routes; auto-scoped by `tenantPrisma` | Direct-firm repo (**implemented**) | No | ✅ **Yes — done** |
| **MatterAssignment** | Join/child (3) | `matterId` + `userId` | unique `[matterId, userId]` | Via parent matter | Parent-scoped (`matter.firmId`) | No | Yes (not yet migrated) |
| **Direction** | Child (3) | `matterId` | `matterId`, `status`, `dueDate` | Routes use `matter: { firmId }` | Parent-scoped; scoped update/delete via `deleteMany`/`updateMany` | No | Yes (pattern proven by Document/KeyDate) |
| **CalendarEvent** | Child (3) | `matterId` | `matterId`, `startDate` | `matter: { firmId }` | Parent-scoped | No | Yes (not yet migrated) |
| **Document** | Child (3) | `matterId` | `matterId`, `storageKey` | `matter: { firmId }` | Parent-scoped (**implemented**) | No | ✅ **Yes — done** |
| **Bundle** | Child (3) | `matterId` | `matterId`, `status` | `matter: { firmId }` | Parent-scoped | No | Yes (not yet migrated) |
| **BundleDocument** | Join/child (3) | via `Bundle` → `Matter` | unique `[bundleId, documentId]` | Via parent bundle/matter | Parent-scoped (two levels) | No | Yes (not yet migrated) |
| **ShareLink** | Child (3) + **intentionally public-by-token** | via `Bundle` → `Matter` | `token` (unique), `expiresAt` | Creation firm-scoped via bundle; **public read by token by design** | Firm-scope creation; public token read is deliberate (expiry + access cap) | No | Yes for creation; public read is intended |
| **EscalationPolicy** | Tenant-owned (1) | `firm_id` | `firmId`; unique `[firmId, tier]` | Auto-scoped by `tenantPrisma`; admin routes | Direct-firm repo | No | Yes (not yet as repo method; already firm-scoped) |
| **Notification** | **User-scoped** (variant of 3) | `userId` (no `firm_id`) | `[userId, readAt]`, `type` | `userId: user.id` (stronger than firm for reads) | User-scope; mutations should match `userId` | Would need `firm_id` for firm-level queries | Reads yes; document mutation guard |
| **Acknowledgement** | Child (3) | via `Notification` + `userId` | `userId`, `status` | Via parent notification/user | User/parent-scoped | No | Yes (not yet migrated) |
| **EscalationEvent** | **Ambiguous (5)** | `calendarEventId`, `escalatedToId` — **loose FKs, no relations, no `firm_id`** | `calendarEventId`, `escalatedToId`, `tier` | **None** (not read by any current route) | **Fail closed** in any new method until a relation/`firm_id` is added | **Yes** (needs `firm_id` or a `Matter`/`CalendarEvent` relation) | ❌ No — document only |
| **KeyDate** | Child (3) | `matterId` | `matterId`, `status`, `dueDate`, `keyDateOwnerId` | `matter: { firmId }` | Parent-scoped (**implemented**) | No | ✅ **Yes — done** |
| **AuditLog** | Tenant-owned (1) | `firm_id` | `[firmId, createdAt]`, `[entityType, entityId]` | Auto-scoped by `tenantPrisma`; `canViewAuditLog` RBAC | Direct-firm, append-only | No | Yes (not yet as repo method; already firm-scoped) |

## Decisions on ambiguity (no silent guessing)
- **EscalationEvent** — the only class-5 model. It has **no relations and no `firm_id`**, only loose
  id columns, and is **not referenced by any current API route**. It **cannot be safely tenant-enforced
  in 1B without a schema change** (add `firm_id`, or a `Matter`/`CalendarEvent` relation). Deferred to
  the schema milestone (1C+). Any new repository method touching it must **fail closed**.
- **User** — dual nature. Firm-member management is tenant-owned and should be firm-scoped; but
  `login`/`register`/`me` are **identity lookups by globally-unique `email`** (or `id` from a verified
  token) and are correct as-is. Documented rather than forced into firm scoping.
- **Notification** — has no `firm_id`; it is scoped by `userId`, which is inherently safe for reads
  (a user only sees their own). Firm-level notification queries would require a schema `firm_id`.
- **ShareLink** — public read by opaque token is an intentional product feature (with expiry and an
  access cap), not a tenancy bug. Only creation is firm-scoped.

## Summary
- **Direct-firm tenant-owned (4):** Matter, EscalationPolicy, AuditLog, User(member context).
- **Parent-scoped children (8):** MatterAssignment, Direction, CalendarEvent, Document, Bundle,
  BundleDocument, ShareLink, KeyDate, Acknowledgement.
- **Auth/session (2):** RefreshToken, User(auth context).
- **Global (1):** Firm.
- **Ambiguous / needs schema (1):** EscalationEvent.
- **Enforced by a 1B repository method today:** Matter, Document, KeyDate (representative of both
  the direct-firm and parent-scoped styles). The rest are documented in
  [unscoped-prisma-usage.md](unscoped-prisma-usage.md) for follow-up milestones.

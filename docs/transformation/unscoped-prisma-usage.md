# Unscoped / Direct Prisma Usage Audit

_Milestone 1B, Part E. Every direct `prisma.<model>.<op>` call site in `src/app/api` (~85 calls),
classified by tenant-scope risk. Purpose: locate mutations that are not themselves firm-scoped._

## Method
Cataloged via `grep -rnoE "prisma\.[a-z]+\.(op)"` over `src/app/api`. The **dominant risk pattern**
found: a route performs a *firm-scoped `findFirst` guard* and then a *mutation keyed by bare `id`*
(`update({where:{id}})` / `delete({where:{id}})`). These are safe **only** while the guard remains;
the mutation itself is not firm-scoped. Milestone 1B fixes two representative cases and documents the
rest.

Risk levels: **High** = unscoped mutation or missing firm check · **Med** = unscoped mutation guarded
by a preceding scoped find · **Low** = read already firm/user-scoped · **N/A** = global/auth/public
by design.

## High-value mutation call sites (security-relevant)

| File | Model.op | firmId present on the mutation? | Scope | Risk | Remediation | Fixed in 1B? |
|---|---|---|---|---|---|---|
| `matters/[matterId]/documents/[documentId]/route.ts:56` | `document.delete({where:{id}})` → **now `documents.deleteById` (deleteMany id+matter.firmId)** | now **yes** | parent | ~~Med~~ → resolved | — | ✅ **Yes** |
| `matters/[matterId]/key-dates/[keyDateId]/route.ts:117` | `keyDate.delete({where:{id}})` → **now `keyDates.deleteById`** | now **yes** | parent | ~~Med~~ → resolved | — | ✅ **Yes** |
| `matters/[matterId]/key-dates/[keyDateId]/route.ts:54` | `keyDate.update({where:{id}})` | no (guarded by find) | parent | Med | repo `keyDates.updateById` | No (next) |
| `matters/[matterId]/directions/[directionId]/route.ts:47` | `direction.update({where:{id}})` | no (guarded) | parent | Med | repo `directions.updateById` | No |
| `matters/[matterId]/route.ts:74,128` | `matter.update({where:{id}})` | no (guarded by `getMatterForUser`) | direct | Med | repo `matters.updateById` | No |
| `matters/[matterId]/bundles/[bundleId]/generate/route.ts:47` | `bundle.update({where:{id}})` | no (guarded) | parent | Med | repo `bundles.updateById` | No |
| `matters/[matterId]/parse-order/route.ts:92` | `matter.update({where:{id}})` | no (guarded by find:25) | direct | Med | repo `matters.updateById` | No |
| `matters/[matterId]/parse-order/route.ts:53,105` | `document.create`, `direction.create` | matterId set; parent not re-verified at create | parent | Med | repo `*.createForMatter` (verifies parent firm) | No |
| `notifications/[notificationId]/acknowledge/route.ts:38,45,53` | `notification.update`, `acknowledgement.update/create` | guarded by `userId` find | user | Low–Med | user-scoped repo | No |
| `firms/[firmId]/members/[userId]/route.ts:31,99` | `user.update({where:{id}})` | guarded by scoped `findFirst` | direct | Med | firm-scoped user repo | No |
| `firms/[firmId]/members/route.ts:74` | `user.create` | firmId from validated body/params | direct | Med | verify `params.firmId === ctx.firmId` + repo | No |

## Reads — already scoped (representative, Low risk)

| Pattern | Files (examples) | Scope |
|---|---|---|
| `matter.findFirst/findMany({where:{...,firmId}})` | `matters/route.ts`, `matters/[matterId]/route.ts`, `.../directions`, `.../documents`, `.../key-dates`, `.../bundles` (parent checks) | direct firm |
| `<child>.findFirst/findMany({where:{..., matter:{firmId}}})` | `calendar/route.ts`, `key-dates/route.ts`, `.../documents/[documentId]`, `.../directions/[directionId]`, `.../bundles/[bundleId]` | inherited via matter |
| `notification.findMany/count({where:{userId}})` | `notifications/route.ts`, `.../acknowledge` | user |
| `dashboard.*count/findMany` (matter/calendar/direction/keyDate/notification) | `dashboard/route.ts` | mixed firm + `matter:{firmId}` + userId |
| `auditLog.findMany/count`, `escalationPolicy.findMany/upsert` | `admin/audit-log`, `admin/escalation-policies` | direct firm + `tenantPrisma` + RBAC |

## Global / auth / public — not firm-scoped by design (N/A)

| File | Model.op | Note |
|---|---|---|
| `auth/login`, `auth/register`, `auth/me` | `user.findUnique/update` | identity by globally-unique email/id |
| `auth/refresh`, `auth/logout` | `refreshToken.*` | session infra, scoped by token/userId |
| `firms/[firmId]/route.ts` | `firm.findUnique/update` | route asserts `user.firmId === params.firmId` |
| `share/[token]/route.ts` | `shareLink.findUnique/update` | **intentionally public** by opaque token (expiry + access cap) |

## Findings summary
- **Fixed in 1B (2):** the two representative unscoped **delete** mutations (Document, KeyDate) now
  match `id + firmId` at the mutation, no longer relying only on a preceding find.
- **Remaining Medium-risk (≈9):** unscoped `update`/`create` mutations still guarded only by a
  preceding scoped find. **No new defect** — these were already guarded; they should be migrated to
  `updateById`/`createForMatter` repository methods in the next milestone(s).
- **No High-risk (fully unscoped, unguarded) mutation found** in the current routes — every mutation
  has at least a preceding scoped find or an RBAC gate. The systemic weakness is *reliance on that
  pattern* rather than scoping the mutation itself.
- Do not "fix" reads or unrelated files merely because they appear here; reads are already scoped.

## Recommended remediation milestones
- **1C / next foundations pass:** migrate the remaining Medium-risk mutations (`Direction`, `Bundle`,
  `CalendarEvent`, `KeyDate.update`, `Matter.update`, notification/acknowledgement, firm-member) to
  repository methods; add `firm_id` (or a relation) to **EscalationEvent** and **Notification** if
  firm-level enforcement is required.
- **Later:** PostgreSQL RLS as defence-in-depth once the repository boundary is broadly adopted.

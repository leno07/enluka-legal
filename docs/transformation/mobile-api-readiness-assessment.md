# Mobile API Readiness Assessment

_Milestone 1B, Part G. Inventories the existing API routes and classifies their readiness for a
future native mobile client. No new mobile auth mechanism is implemented in 1B; a dedicated later
milestone is recommended._

## Key transport finding
- **Access token:** sent as `Authorization: Bearer <jwt>` and read by `getAuthUser` — **mobile-friendly**.
  The API layer does **not** depend on a session cookie for authentication.
- **Refresh token:** stored and read **only via an httpOnly cookie** (`lexsuite_refresh_token`). The
  `auth/refresh` route reads `req.cookies.get(...)`, never a request body. → **cookie-session
  dependent**; a native client cannot drive refresh rotation this way. **This is the primary mobile
  blocker** and must be addressed by a dedicated mobile-token milestone (not 1B — auth format must not
  change now).
- **Edge middleware** gates web routes on the `lexsuite_access_token` cookie; this is a web navigation
  concern and does not affect API Bearer auth (mobile calls the API directly).

## Route classification

| Route group | Suitable web+mobile | Cookie-dependent | Missing validation | Missing stable error codes | Tenant enforced | RBAC | Notes |
|---|---|---|---|---|---|---|---|
| `POST auth/login`, `auth/register` | partial | **yes** (sets refresh cookie) | Zod ✓ | **yes** (string errors) | identity | — | Needs mobile token variant (return refresh in body for secure store) |
| `POST auth/refresh`, `auth/logout` | **no** | **yes** (reads refresh cookie) | n/a | **yes** | session | — | Blocker: refresh only from cookie |
| `GET auth/me` | ✅ | no (Bearer) | n/a | **yes** | identity | requireAuth | Good mobile fit |
| `GET/POST matters`, `GET/PATCH matters/[id]` | ✅ | no | Zod ✓ (write) | **yes** | firm (direct) | mixed | Response includes heavy relations; consider a lean mobile projection |
| `matters/[id]/documents*`, `.../directions*`, `.../bundles*`, `.../key-dates*` | ✅ | no | partial Zod | **yes** | parent (`matter.firmId`) | mixed | Reads scoped; mutations mostly guarded-by-find (see unscoped audit) |
| `parse-order` | ✅ (auth) | no | minimal | **yes** | firm | requireRole | Heavy synchronous work — unsuitable for mobile latency until async (M1C+) |
| `documents/[id]/download` | ✅ | no | n/a | **yes** | parent | requireAuth | Presigned URL flow — good for mobile |
| `GET calendar`, `GET key-dates`, `GET dashboard` | ✅ | no | query only | **yes** | firm / `matter.firmId` / user | requireAuth | Good mobile read fits |
| `notifications*` | ✅ | no | minimal | **yes** | user (`userId`) | requireAuth | Aligns with push; add channel dimension later |
| `admin/audit-log`, `admin/escalation-policies`, `firms/[firmId]*` | ✅ (tablet) | no | partial | **yes** | firm | requireRole/`canViewAuditLog` | Admin — web/tablet-first |
| `GET share/[token]` | N/A (public) | no | n/a | **yes** | public-by-token | none (by design) | Intentional public link |

## Cross-cutting gaps (apply broadly)
- **No stable machine-readable error codes.** Every route returns `{ error: "<human string>" }`. Mobile
  needs stable `code` values (e.g. `MATTER_NOT_FOUND`, `FORBIDDEN`) for reliable client handling.
- **Inconsistent request validation.** Some writes use Zod (`matter`, `key-date`, `direction`); others
  validate ad hoc. Mobile needs uniform, schema-validated inputs (future `packages/validation`).
- **Response shaping.** Several reads return full Prisma records / deep includes. Mobile should get lean,
  explicit projections to limit sensitive data over the wire.
- **Tenant enforcement** is now partially at the repository boundary (Matter/Document/KeyDate); the rest
  still rely on guarded finds — same rules will apply to mobile routes automatically once migrated.
- **No API versioning** and **no RSC-independent contract layer** yet.

## Recommended dedicated later milestone (NOT 1B)
A **Mobile Access & Identity** milestone should deliver:
- Mobile access + refresh tokens (refresh returned to a secure store, not an httpOnly cookie).
- Token rotation and revocation (extend the existing `refresh_tokens` table semantics).
- Secure device registration.
- Biometric re-entry (client-side unlock over a still-valid server session).
- Push-token registration endpoint.
- Deep-link resolution with server-side authorisation (non-secret ids, authorised on resolve).
- Remote logout / lost-device session revocation.
- Mobile API versioning (`/api/v1/...`) gated by the `mobile_api_v1` feature flag.

## What 1B deliberately did NOT do
No mobile authentication mechanism, no `/api/v1` surface, no device/push/deep-link endpoints, and no
change to the current cookie/JWT/refresh formats. The `mobile_api_v1` flag exists (default OFF) purely
as the future gate.

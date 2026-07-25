# Mobile Application Readiness

_Milestone 1B, Part F. A forward-looking architecture recommendation for a future Apple App Store
and Google Play application. **No mobile project, Expo, Capacitor, or native code is created in this
milestone**, and the current repository is **not** restructured now. This is not legal advice and is
not any assurance of store approval._

## 1. Recommended future client shape
A **focused Expo / React Native application** — not a thin WebView wrapper around the full website.
A wrapper would inherit web-only assumptions (cookies, RSC internals, desktop layouts) and tends to
fail store review and deliver a poor mobile experience. A native client should implement a curated
set of high-value journeys against the same authenticated server APIs the web app uses.

## 2. Possible long-term monorepo shape (to evaluate later, not now)
```
apps/
  web/                 # the current Next.js app, moved under apps/web
  mobile/              # future Expo / React Native app
packages/
  contracts/           # shared request/response schemas + machine-readable error codes
  design-tokens/       # shared visual tokens (from 03-ui-ux/styles/tokens.css)
  validation/          # shared Zod schemas reused by web, mobile and API
```
This is a **candidate** to assess when mobile work is scheduled. Adopting it is a dedicated migration
with its own plan; **do not** restructure the repo during 1B. The `contracts`/`validation`/
`design-tokens` split is what makes a real (non-wrapper) mobile client sustainable.

## 3. Proposed first mobile scope (mobile / tablet-first)
- Secure sign-in and MFA.
- Biometric re-entry after a valid authenticated session (not a replacement for real auth).
- Role-aware home screen.
- Work Queue.
- Matter Pulse (read-focused).
- Matter summary and timeline.
- Court deadline alerts.
- Task acknowledgement and completion.
- Secure client/team messages.
- Document preview.
- Camera-based document capture and upload (via server-authorised upload flow).
- Push notifications (minimal payload; see guardrails).
- Deep links into a permitted matter / task / document (authorised on resolution).
- Offline-safe draft notes with controlled synchronisation.
- Account and privacy controls.
- In-app account-deletion request workflow where applicable.

## 4. Keep web / tablet-first initially (defer on phone)
Firm administration · complex permission management · full bundle assembly · bulk data operations ·
bank reconciliation · client/office ledger posting · financial period close · complex reporting
design · workflow-definition administration.

## 5. Mobile architectural guardrails (apply to new 1B code and all future work)
1. Mobile clients must never connect directly to Prisma or PostgreSQL.
2. Mobile clients use authenticated server APIs only.
3. Tenant identity comes from verified server authentication (never the client) — enforced by the
   1B `TenantContext` + `TenantRepository`.
4. API responses must not depend on React Server Component internals.
5. Domain logic must not depend on browser-only APIs.
6. Shared request/response contracts use explicit schemas (Zod today; future `packages/contracts`).
7. API errors expose stable, machine-readable codes.
8. Deep-link identifiers are **non-secret** (`cuid`s) and are authorised on resolution, not trusted.
9. File uploads use server-authorised upload flows (presigned URLs already exist in `src/lib/storage.ts`).
10. A future native client must never store auth tokens in ordinary web storage; use the platform
    secure store (Keychain / Keystore).
11. Mobile secrets must not be embedded in public client bundles.
12. Push payloads contain minimal sensitive information.
13. Notifications must not reveal confidential matter detail on a locked device by default.
14. Remote notification delivery is best-effort, never treated as guaranteed.
15. Account deletion, retention and legal-hold requirements are reconciled explicitly (a legal hold
    can override a deletion request — must be designed, not assumed).
16. Privacy policy and consent controls are reachable inside the app.
17. Every native permission (camera, notifications, biometrics) has a clear user-facing purpose.
18. Mobile API routes apply the **same** RBAC and tenant rules as web routes (the 1B boundary makes
    this reusable server-side).
19. App-store review accounts use isolated demonstration data (no real personal data).
20. Audit events should distinguish web / iOS / Android clients where appropriate (e.g. a client
    channel dimension on `AuditLog` — a future schema addition).

## 6. How 1B already advances mobile-readiness
- `TenantContext` + `TenantRepository` give a **server-side, transport-agnostic** tenant boundary that
  a future mobile API reuses unchanged — tenant identity will come from the verified token, not the
  request body (guardrails 2, 3, 18).
- The feature-flag `mobile_api_v1` exists (default OFF) to gate a future mobile API surface without
  affecting web (guardrail-friendly staged rollout).
- Presigned S3 upload/download already supports server-authorised file flows (guardrail 9).

## 7. Store-planning requirements — TIME-SENSITIVE, re-verify before implementation & submission
These change frequently and **must be re-checked against official Apple and Google documentation
immediately before building/submitting**. Values are intentionally not fixed here.
- Current required Apple SDK / Xcode version (App Store minimum SDK).
- Current Google Play `targetSdkVersion` requirement.
- App privacy disclosures (Apple “privacy nutrition labels”).
- Google Play Data Safety declarations.
- In-app account-deletion requirement (both stores).
- External account-deletion request URL requirement.
- Demonstration account / demo mode for review.
- App review notes.
- Encryption / export-compliance and data-retention declarations.
- Native permission declarations and purpose strings.
- Store screenshots, metadata, support URL.
- Production incident and support contact details.

## 8. Explicitly deferred (not in 1B)
Creating `apps/mobile`, installing Expo/Capacitor, native iOS/Android projects, store builds, and a
dedicated mobile auth mechanism are **all deferred** to a later, dedicated mobile milestone. See
[mobile-api-readiness-assessment.md](mobile-api-readiness-assessment.md) for the API gaps that must
be closed first.

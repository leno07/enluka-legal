# Document Secure Sharing — Design (Milestone 2C2B)

Time-limited bearer-link sharing for a single document. **Not** a full client portal:
no accounts, no messaging, no folders — one link, one document, always expiring.

## Token generation
A share token carries **≥256 bits** of CSPRNG entropy (`randomBytes(32)`, base64url).
The raw token is returned to the creator **exactly once** at creation and is **never
persisted or logged**.

## Hash storage
Only the **SHA-256 hash** of the token is stored (`DocumentShare.tokenHash`, `@unique`).
The raw token cannot be reconstructed from the stored hash. Public resolution hashes
the presented token and looks up by hash; hash comparisons use a constant-time helper.

## Expiry
Every share **must** expire. The default is conservative (**7 days**); the maximum is
configurable (`DOCUMENT_SHARE_MAX_EXPIRY_DAYS`, default **30**, hard-capped at 90) and
the requested value is clamped server-side. There are **no permanent public links**.

## Download limits
An optional `maximumDownloads` is enforced. Successful downloads increment
`downloadCount` **transactionally** (a conditional `updateMany` guards against
concurrent over-use), and the share is flipped to `EXPIRED` when the limit is reached.

## Public route
`/share/document/[token]` (page) → `GET /api/share/document/[token]` (resolution). The
route is **public** (outside the auth middleware matcher). It validates status,
expiry, download limit, document existence, and legal-hold state, then returns a
**5-minute** presigned, **attachment-only** download URL plus the **minimum** public
metadata (file name, size, expiry, downloads remaining). It never exposes matter,
client, internal metadata or the storage key.

## Revocation
Authorised users (`canRevokeShare` → Solicitor+) can revoke a share **immediately**
(status → `REVOKED`, audited). Document deletion revokes all active shares first. A
revoked or expired link returns the same **generic "unavailable"** response.

## Logging restrictions
The audit trail records a **share identifier and firm**, never the token, never a
signed URL, and never plaintext recipient details (an optional recipient email is
stored only as a salted-less SHA-256 hash for notification matching, handled
separately). Public downloads audit the share id with a null user (public actor).

## Search-engine protection
The API sets `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`; the page
sets `robots: { index: false, follow: false }`. Defence in depth against indexing.

## Rate-limiting assumptions
Token resolution should be rate-limited at the edge/proxy in production. This milestone
does not add an application-level limiter (documented gap); the constant-time hash
comparison and generic responses limit oracle value in the meantime.

## Threat model
- **Token guessing** — infeasible at 256 bits.
- **Enumeration / existence oracle** — every rejection is a single generic
  "unavailable"; the resolver never discloses whether a token existed.
- **Timing side-channel** — hashes compared in constant time.
- **Link leakage** — mitigated by short expiry, optional download caps, immediate
  revocation, attachment-only forced download, and legal-hold blocking; the UI tells
  users to share only through an approved channel.
- **Indexing** — noindex headers + robots metadata.
- **Storage-key exposure** — keys are resolved server-side and never returned.

## Limitations compared with a full portal
No recipient authentication, no per-recipient links (one token = one link), no
watermarking, no view-tracking beyond a download count, no in-app messaging, no
application-level rate limiting, and no automatic email delivery (sending is out of
scope and must use an approved secure channel).

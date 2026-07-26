# Document Retention & Legal Hold (Milestone 2C2B)

## Metadata model
`DocumentRetention` (one per document) stores: `classification` (a free-text label
from the firm's approved scheme), `reviewAt` (review date), `disposition`
(`REVIEW`/`RETAIN`/`DESTROY`/`TRANSFER`), `reviewNote`, and legal-hold fields
(`legalHold`, `legalHoldReason`, `legalHoldSetAt`, `legalHoldSetById`). It is
firm-scoped (`firmId`) and firm-indexed (`[firmId, reviewAt]`, `[firmId, legalHold]`).

## Review-only destruction process
This milestone performs **no automated destruction** and **invents no retention
periods**. A `DESTROY` disposition is a **review proposal only** — it never deletes
anything. The system does not calculate legal retention periods; classification uses
configurable labels, not hard-coded legal advice. When no classification has been
applied, the UI shows an explicit **"No retention policy applied"** state.

## Hold activation
Applying a hold requires an **elevated role** (`canManageLegalHold` → Supervisor+) and
a **reason**. It sets `legalHold = true` with the reason, timestamp and actor, and is
audited (`UPDATE` DocumentLegalHold, `legal_hold_applied`).

## Hold release
Releasing requires the same elevated role, a **reason**, and **explicit confirmation**
(`confirm: true` — enforced by the validator). It clears the hold, records the reason
in the review note, and is audited (`legal_hold_released`).

## Deletion blocking
Legal hold is a **security/compliance control enforced server-side and
unconditionally** once a hold record exists — never bypassed by a feature flag:
- `assertDocumentDeletable` / `isDocumentOnHold` gate the document delete path; a held
  document returns **409 LEGAL_HOLD** and the blocked attempt is audited.
- Because no storage-removal path runs without passing this gate, a held document's
  **physical object is protected** too.
- A held document also **cannot be externally shared** (share creation returns 409, and
  public resolution of any pre-existing link is refused).
- The deletion path additionally requires **explicit confirmation** (`?confirm=true`)
  and **revokes any active shares** before the (cascading) delete, which is audited.

## Specialist policy approval requirement
The **retention schedule, disposition rules, and any actual destruction** require
approval by the firm's COLP/DPO and are **out of scope** here. The software enforces
"held ⇒ cannot destroy" and records review metadata; it does not decide what may be
destroyed or when.

## Known limitations
- No automated retention-period calculation, no scheduled review reminders, no
  defensible/automated destruction.
- Retention is per-document; there is no matter- or firm-level bulk policy engine yet.
- Legal-hold scope is per logical document (all its versions), not per version.

## No automated destruction statement
**This system never automatically deletes documents.** All destruction remains a
manual, permission-gated, audited action, and is blocked entirely while a legal hold
is active. No SRA/GDPR compliance is claimed by this milestone.

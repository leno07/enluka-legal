# Contact Backfill Guide (Milestone 2C1)

Turns legacy `Matter.clientName` values into first-class Contacts, safely and reviewably.
Script: `scripts/backfill-matter-contacts.ts` (`npm run backfill:matter-contacts`).
Pure logic: `src/lib/contacts/backfill.ts` (`planMatterContacts`, `parseBackfillArgs`).

## Preconditions
- The `add_contact_foundation` migration is **applied** to the target database.
- You have a clearly-identified, **non-production** database (`DATABASE_URL`).
- You have the specific `firmId` to process. The script never operates across firms.

## Dry-run process (default and mandatory first step)
```bash
npm run backfill:matter-contacts -- --dry-run --firm-id=<firm-id> --report=./backfill-report.json
```
- Dry-run is the DEFAULT — it writes nothing.
- Console output is **counts only** (no client names).
- The optional `--report` file contains proposal names for review and is **sensitive** — handle
  accordingly and delete when done.

## Firm-by-firm execution
Run once per firm with an explicit `--firm-id`. Never batch multiple firms; the script fetches only the
named firm's matters (bounded by `--limit`, default 500).

## Report interpretation
| Field | Meaning |
|---|---|
| `mattersInspected` | Matters fetched for the firm. |
| `alreadyLinked` | Skipped — already have a `clientId` (idempotent). |
| `skippedEmptyName` | Skipped — blank/whitespace client name. |
| `uniqueLegacyNames` | Distinct exact client-name strings among unlinked matters. |
| `proposals` | One per distinct name: `{ displayName, matterIds, ambiguous }`. |
| `linksProposed` | Matters that would be linked (unambiguous single-matter names). |
| `ambiguousGroups` | Names spanning multiple matters — proposed for review, NOT auto-linked. |

## Duplicate handling
Each **distinct exact** `clientName` string → one candidate Contact. Different strings are never merged,
even if similar ("Aldgate Holdings" vs "Aldgate Holdings Ltd" stay separate). Email is never used to
merge.

## Ambiguity handling
A name appearing on **more than one** matter is **ambiguous** (could be the same client or different
clients sharing a name). It is proposed for human review and is **never auto-created or auto-linked** by
`--apply`. Only unambiguous single-matter names are linked automatically.

## Apply (development only)
```bash
npm run backfill:matter-contacts -- --apply --firm-id=<firm-id>
```
Creates a Contact and links the matter **only** for unambiguous single-matter names, each inside its own
transaction. Ambiguous groups are left for manual review/merge. `Matter.clientName` is never changed.

## Rollback approach
- The migration is additive, so a rollback is a schema-level `client_id`/`contacts` drop (a separate,
  reviewed migration — not part of this milestone).
- Data-level: created contacts can be deleted and `Matter.clientId` reset to `null` (the legacy
  `clientName` is intact, so no data is lost). Do this per firm with a reviewed script.

## Restart behaviour
Safe to re-run. Already-linked matters are skipped, so re-running `--apply` does not create duplicate
contacts for links it already made. Ambiguous groups remain untouched across runs.

## Production approval requirements
- Do **not** run against production without: a full backup, a reviewed dry-run report per firm, sign-off
  on ambiguous groups, and a rollback plan.
- No automatic cron/migration job performs the backfill — it is always operator-initiated.

## Prohibition on automatic name-based merging
Under no circumstances does the backfill merge records based on name (or email) similarity. Merging
distinct clients that happen to share a name is a data-integrity and confidentiality risk; all such cases
are surfaced for human decision.

# Staging Rollback Rehearsal (Milestone 2D, Part D)

> **Execution status: BLOCKED (no database/infrastructure).** The rehearsal below is
> the exact, reviewed plan; it must be executed against a **separate** rehearsal
> database (never over the active staging DB without explicit authorisation).

## Principle
Prisma migrations are forward-oriented. **Do not delete migration records** to "roll
back". Because 2C2B/2D migrations are purely **additive**, the safest rollback is:
roll the **application** back to the prior deploy (which ignores the new
tables/columns) and, only if data must be reverted, **restore a backup into a
separate database**.

## Rollback layers
| Layer | Action |
|---|---|
| Application | Redeploy the previous build (Vercel instant rollback / previous image tag). |
| Feature flags | Set ALL transformation flags OFF (instant, no deploy). The app reverts to legacy behaviour; new tables become dormant. |
| Worker | Redeploy previous worker image; drain BullMQ in-flight jobs first. |
| Database (data revert) | Restore the pre-change snapshot into a **rehearsal DB**; verify; promote only with explicit authorisation. |
| Object storage | **Preserve** — objects are content-addressed by key and never overwritten; no rollback needed. Do not delete objects. |
| Redis / queues | Pause producers; let workers drain or purge the affected queue; idempotency (`processed_events`) prevents duplicate side effects on replay. |

## Data created during a failed deploy — how to handle
- **Outbox events**: unpublished rows are safe; the dispatcher is idempotent.
  Re-publication is deduped by `processed_events`.
- **Contact links (backfill)**: additive; `Matter.clientName` is preserved, so
  reverting a link is setting `Matter.clientId = NULL` (reviewed, per-firm).
- **Document-version rows (backfill)**: additive metadata referencing existing
  objects; deleting the v1 rows (reviewed) leaves the documents intact.
- **Secure shares created during tests**: revoke them (below); rows cascade-delete
  with the document if needed.

## Immediate containment for sharing
- **Revoke a single staging share**: `DELETE /api/documents/{id}/shares/{shareId}`.
- **Revoke all shares for a document**: performed automatically on document delete;
  or run a reviewed `UPDATE document_shares SET status='REVOKED' WHERE firm_id=…`.
- **Disable public share resolution immediately**: set
  `FEATURE_DOCUMENT_SECURE_SHARING=off` (the public route then returns the generic
  unavailable response for every token). This is the fastest kill switch.

## Restore rehearsal procedure (separate DB)
```bash
# 1. Create/point at a REHEARSAL database (not active staging).
# 2. Restore the snapshot:
pg_restore --clean --if-exists -d "$REHEARSAL_DATABASE_URL" <snapshot-file>
# 3. Verify schema + a smoke read:
DATABASE_URL="$REHEARSAL_DATABASE_URL" npx prisma migrate status
DATABASE_URL="$REHEARSAL_DATABASE_URL" node -e "…SELECT count(*) FROM matters…"
```

## Recorded results (fill on execution)
| Step | Result | Duration | Manual steps |
|---|---|---|---|
| Backup creation | | | |
| Restore into rehearsal DB | | | |
| Schema verification | | | |
| Application smoke (flags OFF) | | | |
| Data-integrity check | | | |
| Share kill-switch verified | | | |

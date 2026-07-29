# Milestone 3Q-R2B — Backup and Restore Rehearsal Report (s.7)

## Status: BLOCKED — no staging database to back up or restore

A backup/restore rehearsal requires a provisioned staging database (action register
#10, BLOCKED) and database access, neither of which exists in the engineering
environment. No backup was created; no restore was performed; nothing was restored
over any active database.

## Procedure to execute once staging exists (owner: Platform owner)

1. Create a staging DB backup; record a MASKED identifier + timestamp (no DSNs).
2. Restore into a SEPARATE rehearsal database (never over active staging).
3. Verify schema objects against the migration inventory.
4. Compare representative record counts (source vs rehearsal).
5. Verify tenant/firm isolation after restore.
6. Verify application connectivity to the rehearsal database.
7. Verify the previous application build can connect where feasible.
8. Record restore duration and the exact procedure.
9. Retain/remove the rehearsal DB per the approved data policy.

## Determination

Rehearsal **not performed** (BLOCKED). Per s.7, migration execution must not proceed
without a demonstrated restore. Gate A's "backup and restore rehearsed" condition
fails.

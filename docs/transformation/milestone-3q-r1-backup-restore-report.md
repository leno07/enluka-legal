# Milestone 3Q-R1 — Backup and Restore Rehearsal Report (s.7)

## Status: BLOCKED — no staging database to back up or restore

A backup/restore rehearsal requires a provisioned staging database (action register
#10, BLOCKED) and database access, neither of which exists in the engineering
environment. No backup was created and no restore was performed. Nothing was
restored over any active database (there is none to restore over).

## Procedure to execute once staging exists (owner: Platform owner)

1. Create a staging database backup; record a **masked** identifier + timestamp
   only (no connection strings).
2. Restore into a SEPARATE rehearsal database (never over active staging).
3. Confirm the restored schema (expected tables/enums/indexes from the migration
   inventory).
4. Compare representative record counts between source and rehearsal.
5. Verify application connectivity to the rehearsal database.
6. Verify tenant records remain firm-isolated after restore.
7. Record restore duration and any manual steps.
8. Retain or remove the rehearsal database per the approved data policy.

## Determination

Rehearsal **not performed** (BLOCKED on staging provisioning). Per s.7, migration
execution must not proceed without a demonstrated restore — which reinforces that
staging migrations cannot run in 3Q-R1. Gate A's "backup and restore rehearsed"
condition fails.

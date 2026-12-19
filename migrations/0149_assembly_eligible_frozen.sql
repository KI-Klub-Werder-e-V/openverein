-- The number of eligible members (the "von X Mitgliedern" in the minutes) is fixed when the assembly is closed.
-- Before, it was counted again on every read, so a later member change silently changed a closed protocol.
-- Assemblies closed before this migration keep NULL and are still counted live; they are not backfilled, because a
-- count taken today would not be the count that was in force when they were closed.
alter table assembly add column eligible_count int check (eligible_count >= 0);

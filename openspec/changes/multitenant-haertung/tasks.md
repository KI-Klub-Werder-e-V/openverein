# Aufgaben

- [x] Migration `0162_multitenant_hardening.sql`: Per-Org-DEK-Spalte, Rollen, RLS-Policies, `ov_active_purge`, Trigger-Freigabe & `ov_purge_tenant(uuid)`
- [x] `src/server/rls.ts`, `src/server/db.ts` (`createTenantPool`, `verifyTenantRoles`), `src/server/app.ts` & `src/server/index.ts`
- [x] `src/server/crypto.ts` (`k1:`, `v2:`, `OV2\0`, `OVS2`), `src/server/keyCheck.ts` & unauthentifizierte Crypto-Pfade
- [x] `src/server/files/store.ts` (Per-Org-Ablage + Legacy-Fallback) & `ovctl` / `scripts/ovctl-roundtrip.sh`
- [x] Worker-Skalierung & Isolation (`mail/worker.ts`, `jobs/worker.ts`, `webhooks/worker.ts`, `greetings.ts`, `fees.ts`, `payments/service.ts`)
- [x] Streaming-ZIP (`exports/zip.ts`, `exports/full.ts`, `exports/fullJob.ts`, `routes/fullExport.ts`, `routes/operator.ts`) & Non-Superuser-Purge (`tenantPurge.ts`)
- [x] Tests (`tests/multitenantHardening.test.ts` inkl. RLS-Tabellen-Coverage) & Dokumentation (`docs/operations.md`)

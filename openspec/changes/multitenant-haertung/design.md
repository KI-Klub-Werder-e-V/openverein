# Design: Multi-Tenant-Härtung

## Datenbank & RLS (`migrations/0162_multitenant_hardening.sql`, `src/server/rls.ts`, `src/server/db.ts`)
- Rollen `openverein_app` (mandantengebunden via `app.current_org_id`) und `openverein_operator` (`ov_purge_tenant`, `operator_event`, `organization`).
- `ENABLE ROW LEVEL SECURITY` (bewusst ohne `FORCE`, damit der Tabellen-Besitzer im `systemPool` auch ohne Superuser-Rechte für Auth/Setup/System-Tasks arbeitsfähig bleibt).
- `createTenantPool` trennt `systemPool` und `appPool` (`max: 10`), sodass `appPool`-Clients `openverein_app` nie verlassen und im Common Case 0 zusätzliche SQL-Roundtrips entstehen.
- `verifyTenantRoles` verhindert bei `MULTI_TENANT=true` den Start ohne aktive RLS-Rollen.

## Verschlüsselung & Dateispeicher (`src/server/crypto.ts`, `src/server/files/store.ts`, `ovctl`)
- `DATA_KEY` leitet neben `enc` (v1) und `mac` (`blindIndex`) einen Master-KEK (`openverein:kek:v1`) ab, der je Verein einen zufälligen 32-Byte-DEK (`k1:`) schützt.
- Blobs liegen unter `FILES_DIR/<orgId>/<sha[:2]>/<sha>` mit Lese-Fallback auf `<filesDir>/<sha[:2]>/<sha>`; `ovctl backup` prüft beide Pfade.

## Streaming-Export & Non-Superuser-Purge
- `ZipFileWriter` und `buildFullExportToFile` schreiben das ZIP direkt auf Platte (`0o700`/`0o600`), fangen `ENOSPC`/Stream-Fehler ab und verschlüsseln gespeicherte Exporte chunked mit `OVS2`.
- `ov_purge_tenant(uuid)` (`SECURITY DEFINER`) löscht einen Verein in topologischer FK-Reihenfolge über transaktionsgebundenes `ov_active_purge`; `operator_event` bleibt immer unveränderlich.

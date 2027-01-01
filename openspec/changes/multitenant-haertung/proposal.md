# Multi-Tenant-Härtung (RLS, Per-Org-DEK, Per-Org-Dateien, Streaming-Export, Non-Superuser-Purge)

## Hintergrund
OpenVerein unterstützt über `MULTI_TENANT=true` mehrere Vereine auf einer gemeinsamen Instanz im selben PostgreSQL-Schema (`organization_id`). Für den Betrieb vieler Vereine auf einer einzelnen App-Instanz mit niedrigem RAM-Bedarf (~128 MB) soll der Blast-Radius von Fehlern und Vorfällen weiter reduziert werden, ohne auf Schema-per-Tenant oder viele Prozesse auszuweichen.

## Ziele
1. **PostgreSQL Row-Level Security (RLS)** als zweite Schutzschicht über `openverein_app` und `AsyncLocalStorage`-Kontext (inkl. Startup-Prüfung bei `MULTI_TENANT=true`).
2. **Envelope Encryption (Per-Org-DEK)** über `organization.data_key_encrypted` (`k1:`, `v2:`, `OV2\0`, `OVS2`) bei voller Abwärtskompatibilität für `v1:`.
3. **Mandantengetrennter Dateispeicher** unter `FILES_DIR/<orgId>/<sha[:2]>/<sha>` inkl. `ovctl backup`-Unterstützung und Legacy-Fallback.
4. **Worker-Skalierung & Isolation** im Mail-Worker (nur Vereine mit fälligen Nachrichten) sowie Fehlerisolation in periodischen Jobs.
5. **Streaming-Gesamtexport & Non-Superuser-Purge** über dateibasierten `ZipFileWriter`, `OVS2`-Verschlüsselung und `ov_purge_tenant(uuid)` (`openverein_operator`) ohne `session_replication_role = replica`.

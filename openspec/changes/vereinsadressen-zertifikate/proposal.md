## Warum

Mit `MULTI_TENANT=true` hat jeder Verein seinen eigenen Hostnamen, aber der mitgelieferte Caddy holt nur für `DOMAIN` ein Zertifikat. Betreiber mussten ihn bisher selbst umbauen. Ein neuer Verein soll unter seiner Adresse erreichbar sein, sobald er angelegt ist und sein DNS-Eintrag stimmt.

## Was sich ändert

- `GET /api/v1/system/tls-allowed?domain=…` beantwortet Caddys Frage (`ask`), ob es für einen Namen ein Zertifikat holen darf: 200 für den Host von `PUBLIC_URL` und für Hostnamen angelegter Vereine, sonst 404. Beides ohne Inhalt. Ohne `MULTI_TENANT=true` immer 404.
- `deploy/Caddyfile.multi` holt Zertifikate beim ersten Aufruf einer Vereinsadresse (On-Demand-TLS). `deploy/compose.yml` nimmt die Datei, wenn in `deploy/.env` `MULTI_TENANT=true` steht, sonst wie bisher `deploy/Caddyfile`.
- `docs/operations.md` beschreibt den Ablauf und als Alternative ein Wildcard-Zertifikat am eigenen Proxy.

## Bewusst nicht

- Kein Wildcard-Zertifikat im mitgelieferten Caddy: Das braucht eine DNS-Erweiterung je Anbieter und damit ein eigenes Image.
- Keine Route in OpenAPI oder unter den MCP-Werkzeugen: Nur der Webserver fragt hier.

## Folgen

- Die Route ist auch von außen erreichbar. Sie verrät nur, dass ein Name hier bedient wird; das zeigt auch der Verbindungsaufbau zu diesem Namen. Anfragen von außen zählen gegen das normale Limit je IP-Adresse, die Fragen von Caddy nicht.
- Ein Aufruf einer neuen Adresse dauert beim ersten Mal einige Sekunden länger.

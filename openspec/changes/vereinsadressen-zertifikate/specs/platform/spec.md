## ADDED Requirements

### Requirement: Zertifikate für Vereinsadressen
Mit `MULTI_TENANT=true` MUSS (SHALL) der mitgelieferte Caddy für den Hostnamen jedes angelegten Vereins beim ersten Aufruf selbst ein Zertifikat holen und für jeden anderen Namen keines anfordern. Er MUSS dafür die App fragen: `GET /api/v1/system/tls-allowed?domain=…` antwortet ohne Anmeldung mit 200, wenn der Name der Host von `PUBLIC_URL` oder der Hostname eines Vereins ist, sonst mit 404, beides ohne Inhalt. Fragen von Caddy selbst DÜRFEN NICHT am Limit je IP-Adresse scheitern; Anfragen von außen MÜSSEN darunter fallen. Ohne `MULTI_TENANT=true` MUSS die Route immer mit 404 antworten, und Caddy MUSS sich verhalten wie bisher.

#### Scenario: Neuer Verein
- **WHEN** die Betreiber:in einen Verein mit dem Hostnamen `verein-a.example.org` anlegt und jemand diese Adresse zum ersten Mal aufruft
- **THEN** holt Caddy ein Zertifikat für diesen Namen, ohne dass jemand eine Datei ändert

#### Scenario: Fremder Name zeigt auf den Server
- **WHEN** jemand einen Namen auf den Server zeigen lässt, den kein Verein hat
- **THEN** antwortet die Route mit 404, und Caddy fordert kein Zertifikat an

#### Scenario: Ein Verein je Installation
- **WHEN** `MULTI_TENANT` nicht gesetzt ist
- **THEN** antwortet die Route auch für den Host von `PUBLIC_URL` mit 404, und Caddy verwendet `deploy/Caddyfile`

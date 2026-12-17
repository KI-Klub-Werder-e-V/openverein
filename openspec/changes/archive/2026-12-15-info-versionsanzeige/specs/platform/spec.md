## ADDED Requirements

### Requirement: Installierte Version und Update-Prüfung
Das System MUSS (SHALL) Personen mit Leserecht auf die Einstellungen die installierte Version und das Datum des letzten Updates zeigen und auf Knopfdruck prüfen, ob eine neuere Version veröffentlicht ist. Es MUSS (SHALL) dann deren Änderungen und den Befehl für den Server nennen und DARF NICHT (SHALL NOT) ein Update über die Oberfläche anbieten.

#### Scenario: Neuere Version
- **WHEN** eine Admin „Auf Updates prüfen“ drückt und GitHub eine höhere Version nennt
- **THEN** zeigt die Seite diese Version, ihre Änderungen und `./ovctl update`

#### Scenario: GitHub nicht erreichbar
- **WHEN** GitHub nicht antwortet
- **THEN** sagt die Seite das, und die installierte Version bleibt sichtbar

#### Scenario: Ohne Knopfdruck
- **WHEN** jemand den Reiter nur öffnet
- **THEN** fragt der Server GitHub nicht

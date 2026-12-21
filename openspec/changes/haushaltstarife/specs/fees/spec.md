## ADDED Requirements

### Requirement: Fester Haushaltstarif
Das System MUSS (SHALL) eine zentral versionierte Beitragsart für Haushalte mit Mindestzahl und optionaler Höchstzahl führen und den Hauptbeitrag nur einmal je abgerechnetem Zeitraum erheben. Einzelbeiträge für die erfassten Personen enden vor dem Tarifbeginn; bereits abgerechnete Zeiträume dürfen nicht überschrieben werden.

#### Scenario: Gemeinsamer Beitrag
- **WHEN** ein berechtigter Haushalt für einen Zeitraum abgerechnet wird
- **THEN** erhält die zahlende Person eine gemeinsame Rechnung mit genau einem positiven Hauptbeitrag zum Tarifpreis

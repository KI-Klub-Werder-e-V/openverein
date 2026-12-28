## ADDED Requirements

### Requirement: Menüzähler bis zum zuständigen Reiter
Die Navigation MUSS (SHALL) wartende Vorgänge am Hauptpunkt und am zuständigen Reiter anzeigen. Null und fehlendes Leserecht ergeben keine Anzeige. Mobile Bereichsmenüs zeigen die Zahlen ihrer Einträge.

#### Scenario: Vorschau prüfen
- **WHEN** eine Beitragslaufvorschau wartet
- **THEN** zeigen Beiträge und Beitragsläufe jeweils 1

#### Scenario: Offenen Beleg bearbeiten
- **WHEN** ein Vereinszugang Belege vereinsweit lesen darf
- **THEN** zählen Buchhaltung und Belege die offenen Belege des Vereins, bis sie bezahlt oder ungültig sind

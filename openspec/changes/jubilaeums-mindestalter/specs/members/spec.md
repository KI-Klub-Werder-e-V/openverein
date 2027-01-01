## ADDED Requirements

### Requirement: Mindestalter für Mitgliedschaftsjubiläen

Das System SHALL pro Verein unter Einstellungen → Aufnahme eine optionale ganze Altersgrenze von 0 bis 120 speichern und ausschließlich für die Jubiläen der Ehrungsauswertung verwenden.

#### Scenario: Späterer Beginn
- **WHEN** ein am 15.06.1988 geborenes Mitglied am 01.03.1998 eintritt und die Grenze 14 beträgt
- **THEN** zeigt der Bericht die Grenze und am 15.06.2027 das 25-jährige Jubiläum, sofern die Mitgliedschaft an diesem Tag besteht

#### Scenario: Wiedereintritt
- **WHEN** eine neue Mitgliedschaft nach Erreichen der Grenze beginnt
- **THEN** zählt allein ihr Eintritt ohne Anrechnung früherer Zeiträume oder Lücken

#### Scenario: Fehlende oder widersprüchliche Daten
- **WHEN** bei aktiver Grenze die benötigten Daten fehlen oder widersprüchlich sind
- **THEN** erscheint für Berechtigte ein Hinweis zum betroffenen Mitglied anstelle eines Jubiläums

#### Scenario: Keine Grenze
- **WHEN** die Grenze fehlt oder entfernt wird
- **THEN** zählt auch ohne Geburtstag wieder der tatsächliche Eintritt und bereits verliehene Ehrungen bleiben erhalten

#### Scenario: Geschützte Geburtsdaten
- **WHEN** eine Grenze gesetzt ist und das Recht auf Geburtsdaten fehlt
- **THEN** liefert der Bericht weder die Jubiläumsliste noch ihre Datenhinweise und die Oberfläche erklärt die Einschränkung

#### Scenario: Juristische Personen
- **WHEN** eine Altersgrenze aktiv ist und eine juristische Person kein Geburtsdatum hat
- **THEN** erscheint die juristische Person mit einem Hinweis anstelle eines Jubiläums

#### Scenario: Schalttag
- **WHEN** der Geburtstag oder Jubiläumstag auf einen 29. Februar in einem Nichtschaltjahr übertragen wird
- **THEN** gilt der 28. Februar

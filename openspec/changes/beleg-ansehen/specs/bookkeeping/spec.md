## ADDED Requirements

### Requirement: Belegdatei in Buchhaltungstabellen ansehen

Die Anwendung MUSS (SHALL) in Belegliste, eingereichten Auslagen und Kassenbuch eine vorhandene Belegdatei über einen sichtbaren, per Tastatur erreichbaren Link „Beleg ansehen“ zugänglich machen.

#### Scenario: Eintrag mit Belegdatei

- **WHEN** ein Eintrag mit Datei angezeigt wird
- **THEN** öffnet der beschriftete Link am Eintrag die zugehörige Datei in einem neuen Tab

#### Scenario: Eintrag ohne Belegdatei

- **WHEN** ein Eintrag keine Belegdatei hat
- **THEN** erscheint an ihm kein Dateilink

#### Scenario: Eigene Spalte in beiden Tabellen

- **WHEN** die Belegliste oder das Kassenbuch angezeigt wird
- **THEN** steht die Aktion in einer eigenen Spalte „Beleg“ neben Lieferant oder Buchungstext

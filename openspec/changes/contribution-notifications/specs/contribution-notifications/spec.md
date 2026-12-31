## Purpose
Mitgliedsbeiträge werden unabhängig vom externen Dokument als offene Posten verbucht.

## ADDED Requirements
### Requirement: Eigenständige Forderung
Das System SHALL Beiträge ohne Rechnung mit eigener Referenz und optionaler unveränderlicher Mitteilung führen.

#### Scenario: Kein Dokument
- **WHEN** ein positiver Beitrag ohne Dokument gebucht wird
- **THEN** ist eine Teilzahlung möglich und es gibt weder Rechnungsnummer noch PDF

#### Scenario: Mitteilung
- **WHEN** eine Mitteilung verschickt wird
- **THEN** enthält das archivierte PDF die Positionen, Zahlungsdaten und den Empfänger

### Requirement: Versand vor Einzug
Das System SHALL bei rechnungslosen Einzügen Betrag, Termin, Mandat, Gläubiger und Versandfrist prüfen.

#### Scenario: Download
- **WHEN** eine Ankündigung nur heruntergeladen wurde
- **THEN** bleibt der Einzug gesperrt

#### Scenario: Teilzahlung
- **WHEN** der offene Betrag nach Versand sinkt
- **THEN** ist vor Einzug ein passender neuer Versand nachzuweisen

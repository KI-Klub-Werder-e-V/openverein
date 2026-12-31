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

### Requirement: Vorlagen für den Beitragsversand
Der Verein SHALL für Beitragsmitteilungen und SEPA-Lastschriftankündigungen je eine eigene formatierbare Vorlage mit Betreff, Vorschau und Rückkehr zum Standard erhalten.

#### Scenario: Gemischter Versand
- **WHEN** ein Lauf Rechnungen, Mitteilungen und Ankündigungen enthält
- **THEN** erhält jede Person den zum PDF passenden Text mit Referenz, Betrag und Beitragszeitraum sowie bei Ankündigungen dem konkreten Einzugstag, der Mandatsreferenz und der Gläubiger-ID

#### Scenario: Spätere Änderung
- **WHEN** eine Vorlage nach dem Einreihen geändert wird
- **THEN** verwenden bereits eingereihte Nachrichten weiter den zuvor gewählten Text

## MODIFIED Requirements

### Requirement: Mitgliederlisten mit facettierter Suche und gespeicherten Ansichten
Das System MUSS (SHALL) eine tippfehlertolerante globale Suche über Name, Mitgliedsnummer, E-Mail und Ort bieten, Facetten (Status, Gruppe zu einem Datum, Altersbereich, Ein- und Austrittszeitraum, Zahlungsart, Mandatsstatus, Beitragspflicht, Haushalt, offener Saldo über 0, benutzerdefinierte Felder), die über Facetten mit UND und innerhalb einer Facette mit ODER verknüpft werden, eine per Tastatur bedienbare Spaltenauswahl mit Breite und Sortierung je Benutzer:in sowie private oder mit einer Rolle geteilte gespeicherte Ansichten; eine geteilte Ansicht MUSS Spalten weglassen, die die betrachtende Person nicht sehen darf; IBANs DÜRFEN NICHT per Fragment durchsuchbar sein, nur per exakter vollständiger IBAN für Benutzer:innen mit IBAN-Recht; die erste Seite von 2.000 Mitgliedern mit 10 Spalten MUSS in unter 500 ms Serverzeit rendern.

#### Scenario: Geteilte Ansicht beachtet Berechtigungen
- **WHEN** ein:e Trainer:in eine geteilte Ansicht mit einer IBAN-Spalte öffnet
- **THEN** wird die Spalte für sie weggelassen

#### Scenario: Suche nach IBAN-Fragment
- **WHEN** eine Benutzerin nach `DE89 3704` sucht
- **THEN** wird über die IBAN kein Mitglied gefunden

#### Scenario: Nach Beitragspflicht filtern
- **WHEN** ein Mitglied eine zum heutigen Tag gültige Haupt-Beitragszuordnung mit effektivem Betrag über 0 € hat und ein anderes keine Zuordnung hat
- **THEN** erscheint das erste im Filter „beitragspflichtig" und das zweite im Filter „beitragsfrei"

#### Scenario: Zugeordneter Beitrag, der 0 € kostet, gilt als beitragsfrei
- **WHEN** ein Mitglied einen Beitrag zugeordnet hat, dessen effektiver Betrag zum heutigen Tag 0 € ist (etwa durch eine Altersstufe „Kinder frei" oder einen Override von 0 €)
- **THEN** erscheint es im Filter „beitragsfrei" und nicht in „beitragspflichtig", weil im Beitragslauf keine Rechnung entsteht

#### Scenario: Nach einem bestimmten Beitrag filtern
- **WHEN** nach einem bestimmten Beitrag gefiltert wird
- **THEN** erscheinen nur Mitglieder mit einer aktuell gültigen Zuordnung genau dieses Beitrags

#### Scenario: Beitragspflicht-Facette ohne Beitragsrecht
- **WHEN** ein Zugang ohne das Recht „Beiträge" nach Beitragspflicht filtert
- **THEN** lehnt die API die Anfrage mit 403 ab

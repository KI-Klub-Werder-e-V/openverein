## ADDED Requirements

### Requirement: Altersstufen für Geburtstagsgrüße
Die Ehrungsübersicht MUSS (SHALL) runde Geburtstage nach mehreren Altersstufen im gewählten Jahr filtern und die Auswahl zusammen mit den Jubiläumsstufen speichern können.

#### Scenario: Mehrere Stufen
- **WHEN** 18 Jahre und die Stufe ab 100 Jahren ausgewählt sind
- **THEN** enthält die Geburtstagsliste ausschließlich passende Mitglieder des gewählten Jahres und die E-Mail-Aktion übernimmt genau diese Mitglieder
- **AND** Jubiläen und verliehene Ehrungen bleiben von dieser Auswahl unabhängig

#### Scenario: Gespeicherte Ansichten
- **WHEN** eine Ehrungsansicht angewendet wird
- **THEN** gelten beide gespeicherten Auswahlen für das aktuelle Anzeigejahr
- **AND** eine fehlende oder zurückgesetzte Altersauswahl zeigt alle berechtigten runden Geburtstage

#### Scenario: Ungültiger Filter
- **WHEN** eine ungültige Altersauswahl angefragt wird
- **THEN** verweigert die API diese Anfrage und die Oberfläche sperrt Liste und Versand bis zur Korrektur

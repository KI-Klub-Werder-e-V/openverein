## ADDED Requirements

### Requirement: Datenbank trennt Vereine unabhängig vom Anwendungscode
Mit `MULTI_TENANT=true` MUSS (SHALL) das System jede Anfrage vor allen anderen Schritten an den Verein ihres Hostnamens binden und ihre Abfragen unter einer Datenbankrolle ausführen, für die PostgreSQL nur Zeilen dieses Vereins liest, ändert und annimmt. Die Regeln MÜSSEN beim Start aus dem Schema entstehen und jede Tabelle erfassen; eine Tabelle ohne erkennbaren Verein MUSS für Anfragen gesperrt sein. Ein Datenbankzugriff ohne zugeordneten Verein und ohne ausdrückliche Kennzeichnung als Betreiberarbeit MUSS mit einem Fehler abbrechen.

#### Scenario: Vergessener Filter
- **WHEN** eine Abfrage während einer Anfrage an Verein A keinen Filter auf `organization_id` hat
- **THEN** liefert sie nur Zeilen von Verein A

#### Scenario: Schreiben in einen fremden Verein
- **WHEN** eine Anfrage an Verein A eine Zeile mit der `organization_id` von Verein B anlegen will
- **THEN** lehnt die Datenbank das ab

#### Scenario: Sitzung eines anderen Vereins
- **WHEN** jemand mit einer Sitzung von Verein A den Hostnamen von Verein B aufruft
- **THEN** gilt die Person dort als nicht angemeldet

#### Scenario: Hostname ohne Verein
- **WHEN** eine Anfrage auf einem Hostnamen eintrifft, der keinem Verein gehört
- **THEN** sieht sie keine Vereinsdaten

#### Scenario: Neue Tabelle
- **WHEN** eine Migration eine Tabelle mit `organization_id` hinzufügt und der Server startet
- **THEN** gilt die Trennung für sie ohne weiteren Code

#### Scenario: Ein Verein je Installation
- **WHEN** der Server ohne `MULTI_TENANT=true` startet
- **THEN** legt er weder Rolle noch Regeln an

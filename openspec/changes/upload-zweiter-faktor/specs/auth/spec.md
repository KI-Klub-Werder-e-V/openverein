## ADDED Requirements

### Requirement: Rückfrage zum zweiten Faktor beim Hochladen
Das System MUSS (SHALL) die Rückfrage zum zweiten Faktor (Code oder Passkey) auch dann anbieten, wenn eine Aktion mit Step-up eine Datei hochlädt, und die Aktion nach der Bestätigung ausführen. Es DARF NICHT (SHALL NOT) dabei die gezeichnete oder gewählte Datei verwerfen.

#### Scenario: Unterschrift speichern mit abgelaufener Bestätigung
- **WHEN** eine Admin die Unterschrift des Vereins zeichnet und speichert, obwohl die letzte Bestätigung des zweiten Faktors älter als zehn Minuten ist
- **THEN** fragt das System per Dialog nach Code oder Passkey und speichert die Unterschrift nach der Bestätigung

#### Scenario: Bestätigung abgebrochen
- **WHEN** die Admin den Dialog abbricht
- **THEN** zeigt das System den Fehler und behält die gezeichnete Unterschrift im Feld

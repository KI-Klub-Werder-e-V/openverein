## ADDED Requirements

### Requirement: Zu große Anfragen mit deutscher Meldung
Überschreitet eine Anfrage die Größengrenze ihrer Route, MUSS (SHALL) das System mit 413 im Format RFC 9457 und deutschem Titel antworten: „Die Datei ist zu groß.“ bei Datei-Uploads (`application/octet-stream`), sonst „Die Anfrage ist zu groß.“, jeweils mit einem Hinweis im `detail`.

#### Scenario: Zu großes Profilfoto
- **WHEN** ein Mitglied ein Profilfoto über 2 MB hochlädt
- **THEN** lautet die Antwort 413 mit dem Titel „Die Datei ist zu groß.“

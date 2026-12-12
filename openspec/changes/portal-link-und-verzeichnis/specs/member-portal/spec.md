## ADDED Requirements

### Requirement: Verzeichnis ohne Agenten und ohne Personen ohne Geburtsdatum
Das Mitgliederverzeichnis DARF NUR (SHALL) angemeldet im Portal abrufbar sein; einen Abruf mit dem Agenten-Token eines Mitglieds MUSS (SHALL) das System mit 403 `person-required` ablehnen, und die Portalübersicht MUSS (SHALL) für ein Token melden, dass das Verzeichnis nicht verfügbar ist. Natürliche Personen ohne Geburtsdatum DÜRFEN NICHT (SHALL NOT) im Verzeichnis erscheinen, weil sie minderjährig sein können; Organisationen erscheinen unabhängig davon.

#### Scenario: Agenten-Token
- **WHEN** ein Agent mit dem Token eines Mitglieds das Verzeichnis abruft
- **THEN** antwortet das System mit 403 `person-required` und gibt keine Daten anderer Mitglieder heraus

#### Scenario: Kein Geburtsdatum
- **WHEN** bei einem Mitglied, das eine natürliche Person ist, kein Geburtsdatum eingetragen ist
- **THEN** erscheint es nicht im Verzeichnis

#### Scenario: Organisation
- **WHEN** ein Mitglied eine Organisation ohne Geburtsdatum ist
- **THEN** erscheint es im Verzeichnis

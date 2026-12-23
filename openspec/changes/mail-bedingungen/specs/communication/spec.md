## ADDED Requirements

### Requirement: Bedingte Textblöcke in Mailtexten
Das System MUSS (SHALL) in Mailtexten Blöcke `{{#wenn bedingung}} … {{#sonst}} … {{/wenn}}` unterstützen. Der Text vor `{{#sonst}}` erscheint nur, wenn die Bedingung für die empfangende Person erfüllt ist, der Text danach sonst. `{{#sonst}}` ist freiwillig und darf leer sein.

#### Scenario: Bedingung erfüllt
- **WHEN** einer Person im Portal „Bankverbindung ändern“ erlaubt ist und der Text `{{#wenn portal_bank}}` enthält
- **THEN** erhält sie den Text des Wenn-Teils samt gefülltem `{{portal}}`

#### Scenario: Sonst-Zweig
- **WHEN** der Person die Funktion nicht erlaubt ist oder die Adresse keiner Mitgliedschaft gehört
- **THEN** erhält sie den Sonst-Teil, oder nichts, wenn es keinen gibt

#### Scenario: Kein Platz übrig
- **WHEN** eine Marke in einer eigenen Zeile oder einem eigenen Absatz steht und der Block entfällt
- **THEN** bleibt keine Leerzeile zurück

### Requirement: Bedingungen je Portal-Funktion und Empfänger:in
Das System MUSS (SHALL) die Bedingung `portal` (Anmeldung möglich) und je eine Bedingung für jede der zwölf Portal-Funktionen anbieten und nur die Person prüfen, die die Mail bekommt, nach ihrer E-Mail-Adresse mit Vereinsschaltern und Gruppenregeln.

#### Scenario: Gruppenregel
- **WHEN** die Gruppe einer Person „Bankverbindung ändern“ sperrt
- **THEN** erhält sie bei `portal_bank` den Sonst-Zweig, andere Mitglieder den Wenn-Teil

#### Scenario: Haushalt
- **WHEN** eine Person in einem Haushalt mit anderen Mitgliedern eine Mail bekommt
- **THEN** zählen die Regeln der anderen Mitglieder nicht

### Requirement: Bedingungen prüfen und anzeigen
Das System MUSS (SHALL) beim Speichern von Vorlagen und Rundmails offene oder überzählige Marken, unbekannte Bedingungen, Verschachtelung und Bedingungen im Betreff ablehnen, bei formatierten Texten auch Blöcke, die Markup zerschneiden. Der Editor bietet „Bedingung einfügen“, die Vorschau zeigt das Ergebnis für die gewählte Person.

#### Scenario: Offener Block
- **WHEN** ein Text `{{#wenn portal_bank}}` ohne `{{/wenn}}` gespeichert wird
- **THEN** lehnt das System mit einer klaren Meldung ab

#### Scenario: Vorschau
- **WHEN** die absendende Person in der Vorschau ein Mitglied wählt
- **THEN** zeigt die Vorschau den Zweig, den dieses Mitglied bekäme

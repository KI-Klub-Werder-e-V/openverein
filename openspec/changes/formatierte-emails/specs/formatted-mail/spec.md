## ADDED Requirements
### Requirement: Formatierte Nachricht
Die Anwendung MUST freie Nachrichten und Vorlagen mit demselben Rich-Text-Editor bearbeiten und persönlich als HTML und Klartext versenden.
#### Scenario: Vorschau und Zustellung
- **WHEN** ein Mitglied eine Nachricht mit formatiertem Platzhalter erhält
- **THEN** entsprechen die eingesetzten Werte der Vorschau und beide MIME-Alternativen sind lesbar
#### Scenario: Bestehende Vorlage
- **WHEN** eine Klartextvorlage ohne Textänderung gespeichert wird
- **THEN** behält sie ihren bisherigen Text und ihre Platzhalter
#### Scenario: URL-Platzhalter
- **WHEN** eine Vorlage `{{link}}` oder `{{portal}}` im Text oder als vollständiges Linkziel verwendet und der eingesetzte Wert eine zulässige URL ist
- **THEN** ist der Link in der formatierten Nachricht anklickbar und ein eigener Linktext bleibt erhalten
### Requirement: Sichere Inhalte
Der Server MUST HTML über eine Positivliste bereinigen und Platzhalterwerte als Text behandeln.
#### Scenario: Unerwünschtes Markup
- **WHEN** HTML mit aktiven Inhalten oder einem unzulässigen Link eingeht
- **THEN** erscheinen diese weder in Vorschau noch Versand
#### Scenario: Vorschau mit Mitgliedsdaten
- **WHEN** eine Person eine Vorschau für ein konkretes Mitglied anfordert
- **THEN** prüft der Server das Schreibrecht für Kommunikation und den Mitgliederscope

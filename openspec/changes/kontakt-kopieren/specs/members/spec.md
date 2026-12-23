## ADDED Requirements

### Requirement: Kontaktdaten in der Mitgliederansicht lassen sich kopieren
Das System MUSS (SHALL) in den Stammdaten der Mitgliederansicht hinter E-Mail-Adresse und Telefonnummer einen Knopf anbieten, der den Wert unverändert in die Zwischenablage kopiert, sofern ein Wert vorhanden ist und die Person ihn sehen darf. Es DARF NICHT (SHALL NOT) dafür ein Schreibrecht verlangen.

#### Scenario: Wert kopieren
- **WHEN** eine Person den Knopf hinter der E-Mail-Adresse wählt
- **THEN** liegt die Adresse in der Zwischenablage und das System meldet „E-Mail kopiert.“

#### Scenario: Zwischenablage nicht verfügbar
- **WHEN** der Browser das Kopieren verweigert
- **THEN** zeigt das System den Hinweis, dass der Text von Hand markiert und kopiert werden muss

#### Scenario: Kein Wert
- **WHEN** ein Mitglied keine Telefonnummer hat
- **THEN** gibt es hinter dem Feld keinen Kopierknopf

## ADDED Requirements

### Requirement: Haushaltsnamen vorschlagen und pflegen
Die Anwendung MUST Haushaltsnamen aus strukturierten Mitgliederdaten vorschlagen und berechtigten Personen die Bearbeitung vor und nach der Anlage ermöglichen.

#### Scenario: Gemeinsamer Nachname
- **WHEN** alle vorgeschlagenen Mitglieder denselben Nachnamen tragen
- **THEN** erscheint „Familie “ gefolgt vom vollständigen Nachnamen unabhängig vom Kontoinhaber.

#### Scenario: Kein eindeutiger Familienname
- **WHEN** unterschiedliche oder fehlende Nachnamen oder ein zu langer Vorschlag vorliegen
- **THEN** erscheint „Haushalt“ als editierbarer Vorschlag.

#### Scenario: Umbenennen
- **WHEN** eine Person mit vereinsweitem Mitgliederschreibrecht einen gültigen neuen Namen speichert
- **THEN** erscheint er in der Übersicht, bei Vorschlägen und bei den Mitgliedern. Die Änderung wird in derselben Transaktion protokolliert und alle Zuordnungen bleiben erhalten.

#### Scenario: Vorschlag im Seitenpanel bestätigen
- **WHEN** eine Person in der kompakten Vorschlagsliste „Zusammenfassen“ wählt
- **THEN** öffnet sich ein Seitenpanel mit editierbarem Namensvorschlag. „Haushalt anlegen“ erstellt den Haushalt. Abbrechen verwirft den Entwurf.

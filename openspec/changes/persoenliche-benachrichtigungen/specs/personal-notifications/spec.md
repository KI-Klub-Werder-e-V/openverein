## ADDED Requirements
### Requirement: Persönliche Auswahl
Das System MUST nur dem angemeldeten Menschen erlauben, eigene verfügbare Ereignisse je Vereinszugang einzeln zu abonnieren und gemeinsam zu pausieren.
#### Scenario: Mehrere Rollen
- **WHEN** mehrere auch eigene Rollen dasselbe Recht gewähren
- **THEN** erscheint jede passende Option einmal und ist zunächst aus
#### Scenario: Pause
- **WHEN** der Zugang die Pause nach einem Gerätewechsel aufhebt
- **THEN** bleibt die individuelle Auswahl erhalten und während der Pause eingegangene Ereignisse werden nicht nachgeholt

### Requirement: Sichere Zustellung
Das System MUST neue reguläre Anträge an vereinsweite Mitgliederbearbeiter, Portal-Kündigungswünsche an zuständige Mitgliederbearbeiter und Auslagen an vereinsweite Buchhaltungsbearbeiter nach Opt-in asynchron ohne Mitgliedsdaten melden.
#### Scenario: Rechteverlust
- **WHEN** der Zugang vor dem Versand deaktiviert wird, abbestellt oder die Zuständigkeit verliert
- **THEN** entfällt die Nachricht auch bei einem erneuten Versuch
#### Scenario: Versandfehler
- **WHEN** SMTP ausfällt
- **THEN** bleibt der Vorgang gespeichert und fachliche Mails bleiben unabhängig
#### Scenario: Mehrfache Berechtigung
- **WHEN** ein externes Ereignis eintritt
- **THEN** entsteht je aktivem abonniertem Vereinszugang höchstens ein Auftrag unabhängig von der Anzahl der Rollen

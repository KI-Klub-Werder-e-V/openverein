## ADDED Requirements

### Requirement: Austrittsgrund nachträglich ändern
Das System MUSS (SHALL) den Austrittsgrund bei jedem Mitglied mit Austrittsdatum nachträglich setzen, ändern und entfernen lassen, auch bei importierten ehemaligen Mitgliedern, und jede Änderung protokollieren. Ohne Austrittsdatum MUSS das System einen Austrittsgrund ablehnen. Anonymisierte Personen MUSS (SHALL) das System vor jeder Änderung der Stammdaten schützen.

#### Scenario: Grund nach dem Import ergänzen
- **WHEN** jemand mit Schreibrecht bei einem importierten ehemaligen Mitglied den Grund „Umzug“ einträgt
- **THEN** zeigt das Mitglied den Grund, Status und Austrittsdatum bleiben gleich und das Protokoll enthält die Änderung

#### Scenario: Kein Austrittsdatum
- **WHEN** ein Austrittsgrund für ein aktives Mitglied gesendet wird
- **THEN** lehnt das System ihn ab

#### Scenario: Anonymisierte Person
- **WHEN** ein Austrittsgrund für eine anonymisierte Person gesendet wird
- **THEN** lehnt das System ihn ab

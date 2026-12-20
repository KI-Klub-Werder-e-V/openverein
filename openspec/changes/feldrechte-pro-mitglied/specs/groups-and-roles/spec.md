## ADDED Requirements

### Requirement: Feldeinschränkungen gelten je Mitglied und je Rolle
Das System MUSS (SHALL) bei einer Benutzer:in mit mehreren Rollen ein eingeschränktes Feld nur für die Mitglieder zeigen, die im Bereich mindestens einer Rolle liegen, die dieses Feld nicht einschränkt. Eine Rolle ohne Einschränkung DARF (SHALL NOT) die Einschränkung einer anderen Rolle für Mitglieder außerhalb ihres eigenen Bereichs aufheben. Wo kein einzelnes Mitglied vorliegt, MUSS (SHALL) ein Feld, das nur in einem Teil der Gruppen offen ist, als eingeschränkt gelten.

#### Scenario: Zwei Rollen mit verschiedenen Sperren
- **GIVEN** eine Rolle für Gruppe A, die E-Mail und Notiz ausblendet, und eine Rolle für Gruppe B ohne Sperre, beide bei derselben Benutzer:in
- **WHEN** sie die Mitgliederliste und das Detail eines Mitglieds aus Gruppe A öffnet
- **THEN** fehlen E-Mail und Notiz, und bei einem Mitglied aus Gruppe B erscheinen beide

#### Scenario: Export, Suche und Filter folgen demselben Bereich
- **GIVEN** dieselben zwei Rollen
- **WHEN** sie die Liste als CSV, PDF oder vCard ausgibt, nach einer E-Mail-Adresse sucht oder nach „E-Mail vorhanden" filtert
- **THEN** enthält die Ausgabe E-Mail-Adressen nur für Mitglieder aus Gruppe B, und die Suche und der Filter treffen kein Mitglied aus Gruppe A

#### Scenario: Ändern nur dort, wo die Rolle das Feld öffnet
- **GIVEN** dieselben zwei Rollen mit Schreibrecht auf Mitglieder
- **WHEN** die Benutzer:in die E-Mail-Adresse eines Mitglieds aus Gruppe A ändern will
- **THEN** wird das mit 403 abgelehnt, und bei einem Mitglied aus Gruppe B gelingt es

#### Scenario: Sortierung nach einem teilweise offenen Feld
- **GIVEN** dieselben zwei Rollen
- **WHEN** die Benutzer:in die Liste nach E-Mail sortiert
- **THEN** wird das mit 403 abgelehnt, weil die Reihenfolge die Werte aus Gruppe A preisgäbe

#### Scenario: Rollen mit gleicher Sperre ändern nichts
- **GIVEN** eine Benutzer:in, deren Rollen dasselbe Feld alle einschränken, oder eine vereinsweite Rolle ohne Einschränkung
- **WHEN** sie Liste, Detail oder Export öffnet
- **THEN** ist das Feld überall gesperrt beziehungsweise überall offen, wie bisher

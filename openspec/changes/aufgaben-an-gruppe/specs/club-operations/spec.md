## ADDED Requirements

### Requirement: Aufgaben an eine Gruppe
Das System MUSS (SHALL) erlauben, eine Aufgabe statt einer Person einer Vereinsgruppe zu geben, und höchstens eines von beiden zulassen. Zuständig MÜSSEN (SHALL) die aktiven Zugänge sein, deren E-Mail-Adresse die einer Person mit aktueller Zugehörigkeit zur Gruppe ist; die Zuordnung MUSS (SHALL) beim Lesen berechnet werden.

#### Scenario: Aufgabe an den Vorstand
- **GIVEN** drei Mitglieder der Gruppe „Vorstand“, von denen zwei einen Zugang mit gleicher E-Mail-Adresse haben
- **WHEN** ein Admin eine Aufgabe an die Gruppe „Vorstand“ gibt
- **THEN** zeigt die Aufgabe „Vorstand“ mit zwei Zugängen, und das dritte Mitglied ohne Zugang ist nicht beteiligt

#### Scenario: Zuständigkeit folgt der Gruppe
- **WHEN** ein Mitglied mit Zugang später in die Gruppe aufgenommen wird, oder seine Zugehörigkeit endet
- **THEN** sieht es die Aufgabe ab dann unter „Meine“ beziehungsweise nicht mehr und darf sie nicht mehr ändern

#### Scenario: Person oder Gruppe
- **WHEN** eine Aufgabe zugleich einer Person und einer Gruppe gegeben wird
- **THEN** lehnt das System mit einer Eingabeprüfung ab; wer beim Ändern eine Gruppe nennt, löst die Person, und umgekehrt

#### Scenario: Gruppe ohne Zugang
- **WHEN** keine Person der Gruppe einen Zugang hat
- **THEN** ist die Gruppe in der Auswahl nicht wählbar und mit „kein Zugang“ gekennzeichnet, und der Server lehnt sie beim Anlegen und Umhängen mit einer Eingabeprüfung ab; eine Aufgabe darf ihre Gruppe behalten, auch wenn inzwischen niemand mehr zuständig ist

### Requirement: Zuständige Zugänge bearbeiten und erfahren
Das System MUSS (SHALL) einer Aufgabe an eine Gruppe alle zuständigen Zugänge unter „Meine“ und in der Zahl der Übersicht zeigen, ihnen das Ändern und Erledigen erlauben und beim Anlegen oder Umhängen jedem zuständigen Zugang außer der gebenden Person eine E-Mail schicken.

#### Scenario: Mail und Meine
- **WHEN** ein Admin eine Aufgabe an die Gruppe „Vorstand“ gibt
- **THEN** sehen die beiden Zugänge sie unter „Meine“ und bekommen je eine E-Mail, und spätere Änderungen verschicken nichts

#### Scenario: Erledigt für alle
- **WHEN** ein zuständiger Zugang die Aufgabe abhakt
- **THEN** gilt sie für die ganze Gruppe als erledigt, und `done_by` nennt diesen Zugang

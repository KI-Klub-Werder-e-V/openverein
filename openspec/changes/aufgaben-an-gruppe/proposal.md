## Why

Eine Aufgabe hat bisher genau eine zuständige Person. Viele Aufgaben gehören aber dem Vorstand oder einem Team: „Protokoll genehmigen“, „Hallenzeiten klären“. Wer sie einer Person gibt, wählt willkürlich, und die anderen sehen sie nicht unter „Meine“. Wer sie niemandem gibt, hat keine Zuständigkeit.

## What Changes

- Eine Aufgabe kann statt einer Person einer **Vereinsgruppe** gegeben werden. Höchstens eines von beiden: Person oder Gruppe.
- **Zuständig sind die Zugänge, deren E-Mail-Adresse die eines Mitglieds der Gruppe ist** (aktuelle Gruppenzugehörigkeit, Status aktiv, künftig oder gekündigt). Zugang und Mitglied sind sonst nicht verbunden; die Mitgliederansicht nutzt dieselbe Zuordnung für den Hinweis „Hat einen Zugang zur Verwaltung“. Die Zuordnung wird beim Lesen berechnet: Wer später in die Gruppe kommt oder sie verlässt, sieht die Aufgabe ab dann beziehungsweise nicht mehr.
- „Meine“ und die Zahl in der Übersicht zählen Aufgaben an Gruppen mit. Wer zur Gruppe gehört, darf die Aufgabe ändern und erledigen (`done_by` hält fest, wer).
- Beim Anlegen oder Umhängen geht die Mail an jeden Zugang der Gruppe, außer an die Person, die die Aufgabe gibt. Spätere Änderungen verschicken nichts.
- Neue Route `GET /tasks/groups` (Gruppen mit der Zahl der zuständigen Zugänge) für die Auswahl; eine Gruppe ohne Zugang ist nicht wählbar.
- Die Oberfläche zeigt Personen und Gruppen in einer Auswahl und nennt bei der Aufgabe Gruppe und Zahl der Zugänge.
- Migration `0154_task_assignee_group.sql`: Spalte `assignee_group_id` mit Prüfung „Person oder Gruppe“.

Nicht enthalten: eine feste Verbindung zwischen Zugang und Mitglied (die Zuordnung bleibt die E-Mail-Adresse), Zuweisung an eine Rolle, mehrere Personen oder mehrere Gruppen je Aufgabe.

## Capabilities

### Modified Capabilities
- `club-operations`: Aufgaben an eine Gruppe.

## Impact

- `src/server/routes/tasks.ts`, `src/server/tasks/group.ts`, `src/server/routes/access.ts` (Zahl in der Übersicht), `src/shared/tasks.ts`, `src/web/pages/Tasks.tsx`
- Migration `0154`
- Eine gemeinsame E-Mail-Adresse zählt für beide Personen: Hat ein Kind in der Gruppe die Adresse der Eltern, und die Eltern haben einen Zugang, gehören die Eltern zur Gruppe.

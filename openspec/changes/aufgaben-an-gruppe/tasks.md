## 1. Daten und Server

- [x] 1.1 Migration `0154_task_assignee_group.sql`: Spalte, Prüfung „Person oder Gruppe“, Index
- [x] 1.2 `src/server/tasks/group.ts`: Zuordnung Zugang und Gruppe über die E-Mail-Adresse
- [x] 1.3 `tasks.ts`: Anlegen, Ändern, Liste, „Meine“, Rechte, Mail an die Gruppe, `GET /tasks/groups`
- [x] 1.4 Zahl „Meine Aufgaben“ in der Übersicht

## 2. Oberfläche

- [x] 2.1 Auswahl mit Personen und Gruppen, Anzeige an der Aufgabe

## 3. Tests

- [x] 3.1 `tests/taskGroups.test.ts`: Zuordnung, „Meine“, Rechte, Gruppe folgt dem Mitglied, Mail, Person oder Gruppe, ehemalige Mitglieder und archivierte Gruppen

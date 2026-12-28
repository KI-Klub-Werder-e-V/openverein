## 1. Rechteprüfung

- [x] 1.1 `fieldState`, `fieldsMixed` und die strengere `restrictedFields` in `policy.ts`
- [x] 1.2 `fieldPredicate`, `openedFields` und `hiddenFor` in `members/query.ts`; Detail je Mitglied

## 2. Mitglieder-Routen

- [x] 2.1 Liste, CSV, PDF, vCard und Mitgliedsbescheinigung je Mitglied
- [x] 2.2 Suche, Filter „E-Mail" und „Alter" antworten nur für Mitglieder mit offenem Feld
- [x] 2.3 Ändern eines Mitglieds prüft das Feld am Mitglied

## 3. Tests

- [x] 3.1 `tests/memberFieldScopes.test.ts`: zwei Rollen, gleiche Sperren, vereinsweite Rolle
- [x] 3.2 Gegenprobe gegen den alten Stand: fünf Tests schlagen dort fehl

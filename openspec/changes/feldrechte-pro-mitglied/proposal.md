## Why

Wer mehrere Rollen hält, bekommt für jede Rolle einen eigenen Bereich (Gruppen) und eigene Feldsperren. Bisher hat die Rechteprüfung beides getrennt behandelt: Der Bereich war die Vereinigung aller Rollen, ein Feld war nur dann gesperrt, wenn **jede** lesende Rolle es sperrte. Eine Rolle ohne Sperre hob damit die Sperre einer anderen Rolle für alle Mitglieder auf, nicht nur für die Gruppen, für die sie gilt.

Beispiel: Eine Rolle gilt für Gruppe A und blendet E-Mail und Notiz aus, eine zweite gilt für Gruppe B und blendet nichts aus. Erwartet wird, dass E-Mail und Notiz nur in Gruppe B erscheinen. Tatsächlich erschienen sie auch in Gruppe A.

Für die IBAN gilt das schon richtig (`ibanActor`, Issue #164): nur Rollen ohne Sperre öffnen das Feld, und das je Mitglied innerhalb ihres eigenen Bereichs. Dieser Slice überträgt das auf die übrigen Felder.

## What Changes

- `policy.ts`: Der Sichtbereich eines Felds ist die Vereinigung der Bereiche genau der Rollen, die es nicht sperren. Daraus folgt je Feld einer von drei Zuständen: überall offen, nirgends offen oder nur in bestimmten Gruppen offen.
- `restrictedFields()` zählt ein Feld, das nur in einem Teil der lesbaren Gruppen offen ist, als gesperrt. Das gilt für alle Stellen, an denen kein einzelnes Mitglied vorliegt (Sortierung, Serienmail, Berichte, Import, Dubletten, Haushalte). Wer nur Rollen mit gleicher Sperre hält, merkt keinen Unterschied.
- Wo ein Mitglied vorliegt, entscheidet dessen Gruppe: Mitgliederliste, Detail, CSV, PDF und vCard, Mitgliedsbescheinigung, Suche in der Liste, die Filter „E-Mail" und „Alter" sowie das Ändern eines Mitglieds. Die Suche und beide Filter antworten nur für Mitglieder, deren Wert die Rolle sehen darf.
- Die Sortierung nach einem Feld, das nur in einem Teil der Gruppen offen ist, bleibt gesperrt, weil sie die Reihenfolge der versteckten Werte preisgäbe.
- Kein Schema, keine Migration, keine neue API-Route.

## Capabilities

### Modified Capabilities
- `groups-and-roles`: Einschränkungen auf Feldebene gelten je Mitglied und je Rolle.

## Impact

- `src/server/policy.ts`, `src/server/members/query.ts`, `src/server/routes/members.ts`
- Rechte-Ansicht („Rechte prüfen") zeigt ein Feld, das nur in einem Teil der Gruppen offen ist, weiterhin als eingeschränkt.
- Tests: `tests/memberFieldScopes.test.ts`

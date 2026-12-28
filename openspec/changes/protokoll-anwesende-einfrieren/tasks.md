## 1. Daten

- [x] 1.1 Migration `0149_assembly_eligible_frozen.sql`: Spalte `assembly.eligible_count`
- [x] 1.2 `eligibleCount` in `src/server/routes/assemblies.ts`, beim Abschließen gespeichert, in `detail()` bei abgeschlossenen Versammlungen gelesen

## 2. Audit

- [x] 2.1 `src/server/routes/groups.ts`: `member.group_ended` nur bei neu gesetztem Ende

## 3. Tests

- [x] 3.1 `tests/assemblies.test.ts`: Y bleibt nach Abschluss stabil
- [x] 3.2 `tests/groupMembershipEdit.test.ts`: Audit-Aktion beim Wiederöffnen und beim Verschieben des Endes

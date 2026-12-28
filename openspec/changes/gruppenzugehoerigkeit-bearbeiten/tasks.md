## 1. API

- [x] 1.1 `membershipPatch` in `src/shared/groups.ts`: `validFrom` optional, mindestens ein Feld
- [x] 1.2 `PATCH /group-memberships/:id` in `src/server/routes/groups.ts`: Beginn und Ende, Prüfung Ende vor Beginn, Audit `member.group_changed`
- [x] 1.3 Audit-Label „Gruppenzeitraum geändert“ in `src/shared/access.ts`

## 2. Oberfläche

- [x] 2.1 `CourtLines` mit Schaltfläche „Zeitraum bearbeiten“ (`onEdit`)
- [x] 2.2 `GroupsSection` in `src/web/components/MemberSheet.tsx`: Formular „ab“ und „bis (leer = offen)“

## 3. Tests

- [x] 3.1 `tests/groupMembershipEdit.test.ts`: Beginn, Beginn und Ende, Ende vor Beginn, Überlappung, leere Änderung, Audit
- [x] 3.2 `e2e/85-group-dates-edit.spec.ts`: Korrektur im Mitgliedsblatt, Fehler bei Ende vor Beginn, Speichern

## 4. Abschluss

- [x] 4.1 Vollständige Suite, Lint, Typecheck
- [x] 4.2 `openspec validate --strict`

## 1. Daten

- [x] 1.1 Migration `migrations/0149_vorstand_role.sql`: Seed-Funktion um Rolle `board` erweitert, Nachtrag für bestehende Vereine
- [x] 1.2 Eigene Rolle „Vorstand“ vorhanden: keine eingebaute Rolle anlegen

## 2. Tests

- [x] 2.1 `tests/roles.test.ts`: unveränderlich und kopierbar; Mitglieder lesen und schreiben, IBAN und Notizen ausgeblendet, Einstellungen, Zugänge und API gesperrt; eigene Rolle „Vorstand“ vorhanden
- [x] 2.2 `e2e/78-board-role.spec.ts`: Rolle in der Liste, schreibgeschützte Ansicht mit ausgeblendeten Feldern
- [ ] 2.3 Vollständige Vitest-Suite läuft (braucht die Testdatenbank auf Port 54329)
- [ ] 2.4 Playwright-Suite läuft (braucht Datenbank und Server)

## 3. Abschluss

- [x] 3.1 `npm run typecheck` und `npm run lint` ohne Fehler
- [ ] 3.2 `openspec validate --strict`

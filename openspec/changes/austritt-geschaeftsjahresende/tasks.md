## 1. Rechnung und Daten
- [x] 1.1 `fiscalYearEnd` und `proposeExitDate` mit Monat in `src/shared/dates.ts`, Tests in `dates.test.ts`
- [x] 1.2 Migration `0157_exit_at_fiscal_year_end.sql`, Typen in `db.ts` und `shared/organization.ts`
- [x] 1.3 `fiscalStartMonth` in `termination.ts`, in `exitDates`, `GET /members/exit-proposal` und Portal verwenden

## 2. Oberfläche und Doku
- [x] 2.1 Auswahl und Hinweis in den Vereinseinstellungen
- [x] 2.2 Anleitung (Verein einrichten), Werkzeugliste neu erzeugen

## 3. Prüfung
- [x] 3.1 Server-Test `membersTermination.test.ts`
- [x] 3.2 typecheck, lint, docs:check, voller Testlauf, `openspec validate --strict`

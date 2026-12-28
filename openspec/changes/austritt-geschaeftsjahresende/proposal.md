## Why

„Austritt möglich“ kennt bisher zu jedem Tag, Monatsende, Quartalsende, Halbjahresende und Jahresende. Jahresende heißt immer der 31. Dezember. Ein Verein mit Geschäftsjahr April bis März kann „zum Ende des Geschäftsjahres“ (31. März) nicht einstellen. Die Einstellung für den Beginn des Geschäftsjahres gibt es schon (`ledger_setting.fiscal_year_start_month`), sie wirkt aber nur in Buchhaltung und Export.

## What Changes

- Neuer Wert „zum Ende des Geschäftsjahres“ für `exit_at`. Das vorgeschlagene Austrittsdatum ist der letzte Tag des Geschäftsjahres, in dem die Kündigungsfrist endet.
- Das Geschäftsjahr kommt aus den Buchhaltungs-Einstellungen. Ohne eigene Einstellung ist es das Kalenderjahr, der Wert verhält sich dann wie „zum Jahresende“.
- Der Vorschlag gilt überall, wo bisher gerechnet wurde: Kündigung im Mitgliederdatensatz (Vorschau und Vorschlag), Portal („Kündigen“ und Vorschlag in „Meine Daten“).
- Die Auswahl in den Vereinseinstellungen bekommt den Wert und einen Hinweis, wo das Geschäftsjahr eingestellt wird.
- Migration `0157_exit_at_fiscal_year_end.sql`: erweitert die Prüfung auf `exit_at`.

Nicht enthalten: „Halbjahresende“ und „Quartalsende“ richten sich weiter nach dem Kalender. Quartale eines Geschäftsjahres ab April enden ohnehin zum 30.6., 30.9., 31.12. und 31.3. Nur das Halbjahr weicht ab (30.9. und 31.3. statt 30.6. und 31.12.).

## Capabilities

### Modified Capabilities
- `members`: Austrittsdatum zum Ende des Geschäftsjahres.

## Impact

- `src/shared/dates.ts` (`fiscalYearEnd`, `proposeExitDate` mit Monat), `src/shared/organization.ts`, `src/server/db.ts`
- `src/server/members/termination.ts` (`fiscalStartMonth`, `exitDates`), `src/server/routes/members.ts`, `src/server/routes/portal.ts`
- `src/web/pages/settings/ClubSettings.tsx`
- Migration `0157`, Anleitung Kapitel „Verein einrichten“

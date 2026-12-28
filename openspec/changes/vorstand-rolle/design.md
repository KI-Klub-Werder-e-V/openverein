## Context

Eingebaute Rollen werden pro Verein in `ov_seed_builtin_roles` (SQL-Funktion) angelegt. Neue Vereine erhalten sie bei der Einrichtung (`src/server/routes/auth.ts`, `createClub`), bestehende über die Migration. Eingebaute Rollen sind per Trigger unveränderlich.

## Decisions

- **Eine Migration statt Code.** Die Rolle ist Daten, keine Logik. Die Oberfläche listet alle Rollen aus der Datenbank, daher ist keine Änderung an Oberfläche oder API nötig.
- **Keine Doppelung.** `role.name` ist je Verein eindeutig. Gibt es schon eine eigene Rolle „Vorstand“, legt die Seed-Funktion keine eingebaute an (`where not exists`). Die eigene Rolle wird nicht angefasst.
- **Rechte nach dem Issue, konservativ.** Finanzen nur lesend (Beiträge, Rechnungen, Buchungen, Spenden). Bank und SEPA ganz gesperrt, weil Kontodaten zur Kassenführung gehören. Keine Einstellungen, Zugänge, API, Audit, Importe und Führungszeugnisse.
- **Ausgeblendet: IBAN und Notizen.** Dieselben Felder wie bei der Trainer:in, minus Geburtsdatum, damit Ehrungen und Jubiläen weiter funktionieren.
- **Zweiter Faktor ist Pflicht.** Die Rolle liest Rechnungen, Buchungen und Spenden. Wie Steuerberatung und Kassenprüfung steht `board` deshalb in `MFA_ROLES`.

## Risks

- Hat ein Verein eine eigene Rolle „Vorstand“, fehlt die eingebaute Rolle dort. Die Rolle ist dann nur über die eigene nutzbar, nicht als Vorlage im Sinne der Spec.

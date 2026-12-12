## 1. Portal-Kündigung

- [x] 1.1 Test: Portal-Kündigung übernehmen beendet Gruppen und Beiträge zum Austrittsdatum, hält sie in `termination_ended` fest, Zurücknehmen stellt sie wieder her (`tests/portal.test.ts`)
- [x] 1.2 `routes/changes.ts`: Beitragssperre, `endWithMembership`, `termination_ended`; handgeschriebene Gruppenänderung entfernt

## 2. Anonymisierung

- [x] 2.1 Test: jede Freitextspalte personenbezogener Tabellen steht in `ERASURE_FREE_TEXT`; Ausleihnotiz, Arbeitsstunden-Text und Beitragsbegründung sind nach der Anonymisierung leer (`tests/privacy.test.ts`)
- [x] 2.2 `gdpr/service.ts`: `ERASURE_FREE_TEXT` und das Leeren von `inventory_loan.note`, `work_hour_entry.text`, `fee_assignment.override_reason`

## 3. Nachprüfung (Codex)

- [x] 3.1 Test: Prüfnetz um Tabellen einen Fremdschlüssel weiter erweitert; Grund einer Beitragspause ist nach der Anonymisierung ersetzt, Zeitraum bleibt
- [x] 3.2 `gdpr/service.ts`: `fee_adjustment.reason` überschreiben; neue Spalten des Prüfnetzes in `ERASURE_FREE_TEXT`

## 4. Prüfung

- [x] 4.1 `npm run typecheck`, `npm run lint`, betroffene Tests

# Mandatsablauf nach der letzten Lastschrift

## Why

Issue #229: Nach dem Import liefen rund 290 Mitglieder ohne gültiges Mandat, obwohl sie regelmäßig eingezogen wurden. Der nächtliche Job setzte Mandate auf „abgelaufen“, sobald das Unterschriftsdatum mehr als 36 Monate zurücklag und kein Datum der letzten Lastschrift bekannt war. Die Regel selbst ist richtig, sie zählt nur vom falschen Datum.

## What Changes

- Der Ablauf zählt ab der letzten Lastschrift. Ist sie nicht bekannt, zählt ein bereits genutztes Mandat ab dem Import. Nur ein nie genutztes Mandat zählt ab dem Unterschriftsdatum.
- Der Probelauf des Mandatsimports weist darauf hin, wenn bei einer Folgelastschrift das Datum der letzten Lastschrift fehlt.
- Eine Migration holt Mandate zurück, die die alte Regel abgelaufen hat und deren letzte Lastschrift innerhalb von 36 Monaten liegt. Sie protokolliert das als `mandate.reactivated`. Widerrufene, abgeschlossene und Einmal-Mandate bleiben unverändert.
- Die Anleitung beschreibt die Regel neu.

## Impact

Keine API-Änderung. Eine neue Migration `0150_mandate_expiry_by_last_use.sql`. Betroffen: `src/server/members/status.ts`, `src/server/routes/imports.ts`, `tests/mandateExpiry.test.ts`.

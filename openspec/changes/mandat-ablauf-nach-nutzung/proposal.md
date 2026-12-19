# Mandatsablauf nach der letzten Lastschrift

## Why

Issue #229: Nach dem Import liefen rund 290 Mitglieder ohne gültiges Mandat, obwohl sie regelmäßig eingezogen wurden. Der nächtliche Job setzte Mandate auf „abgelaufen“, sobald das Unterschriftsdatum mehr als 36 Monate zurücklag und kein Datum der letzten Lastschrift bekannt war. Die Regel selbst ist richtig, sie zählt nur vom falschen Datum.

## What Changes

- Der Ablauf zählt ab der letzten Lastschrift. Ist sie nicht bekannt, zählt ein bereits genutztes Mandat ab dem Import. Nur ein nie genutztes Mandat zählt ab dem Unterschriftsdatum.
- Der Probelauf des Mandatsimports weist darauf hin, wenn bei einer Folgelastschrift das Datum der letzten Lastschrift fehlt.
- Eine Migration holt Mandate zurück, die die alte Regel abgelaufen hat und deren letzte Lastschrift innerhalb von 36 Monaten liegt. Sie protokolliert das als `mandate.reactivated`. Widerrufene, abgeschlossene und Einmal-Mandate bleiben unverändert.
- Am Mandat lässt sich das Datum der letzten Lastschrift nachtragen („Letzte Lastschrift eintragen“). Es wird als übernommene Historie gespeichert und bleibt beim Freigeben eines Einzugslaufs erhalten. Ein abgelaufenes Mandat wird wieder aktiv, wenn das Datum innerhalb von 36 Monaten liegt. Das Datum darf nicht vor der Unterschrift und nicht in der Zukunft liegen.
- Die Anleitung beschreibt die Regel neu.

## Impact

Keine API-Änderung. Eine neue Migration `0150_mandate_expiry_by_last_use.sql`. Neue Route `POST /api/v1/mandates/:id/last-collected` (Zod-Schema, Audit `mandate.last_collected_set` in derselben Transaktion, OpenAPI-Snapshot aktualisiert). Betroffen: `src/server/members/status.ts`, `src/server/routes/imports.ts`, `src/server/routes/sepa.ts`, `src/web/components/MemberMandate.tsx`, `tests/mandateExpiry.test.ts`.

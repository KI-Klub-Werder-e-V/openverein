## 1. Regel

- [x] 1.1 `lastUseOf` in `src/server/members/status.ts`, Ablauf nach der letzten Nutzung
- [x] 1.2 Hinweis im Probelauf des Mandatsimports, wenn das Datum der letzten Lastschrift fehlt

## 2. Bestand

- [x] 2.1 Migration `0150_mandate_expiry_by_last_use.sql`: fälschlich abgelaufene Mandate zurückholen und protokollieren

## 3. Tests

- [x] 3.1 `tests/mandateExpiry.test.ts`: Fälle der Regel, Probelauf und Übernahme, Migration
- [x] 3.2 Gegenprobe: mit der alten Regel schlägt der Fall „übernommen ohne Datum“ fehl

## 4. Doku

- [x] 4.1 `docs/anleitung/04-bank-und-sepa.md`: Zeile „Abgelaufen“

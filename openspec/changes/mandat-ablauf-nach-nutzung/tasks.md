## 1. Regel

- [x] 1.1 `lastUseOf` in `src/server/members/status.ts`, Ablauf nach der letzten Nutzung
- [x] 1.2 Hinweis im Probelauf des Mandatsimports, wenn das Datum der letzten Lastschrift fehlt

## 2. Bestand

- [x] 2.1 Migration `0150_mandate_expiry_by_last_use.sql`: fälschlich abgelaufene Mandate zurückholen und protokollieren

## 3. Tests

- [x] 3.1 `tests/mandateExpiry.test.ts`: Fälle der Regel, Probelauf und Übernahme, Migration
- [x] 3.2 Gegenprobe: mit der alten Regel schlägt der Fall „übernommen ohne Datum“ fehl

## 4. Nachtragen des Datums

- [x] 4.1 `POST /mandates/:id/last-collected` in `src/server/routes/sepa.ts`: Datum prüfen, als übernommene Historie speichern, abgelaufenes Mandat reaktivieren
- [x] 4.2 Oberfläche in `MemberMandate.tsx`: „Letzte Lastschrift eintragen“ am aktiven Mandat ohne Datum und am abgelaufenen Mandat
- [x] 4.3 Tests: Reaktivierung, Datum zu alt, Datum ohne Lastschrift, Rückschritt verhindert, Fehlerfälle, Einmal-Mandat
- [x] 4.4 OpenAPI-Snapshot um `postMandatesIdLastCollected` ergänzt

## 5. Doku

- [x] 5.1 `docs/anleitung/04-bank-und-sepa.md`: Zeile „Abgelaufen“

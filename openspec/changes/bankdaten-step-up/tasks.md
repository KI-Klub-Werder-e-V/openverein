## 1. Server

- [x] 1.1 `PATCH /organization`: Step-up und Person-Pflicht bei Änderung von IBAN, BIC, Bankname, Gläubiger-ID
- [x] 1.2 `POST` und `DELETE /organization/signature`: Step-up und Person-Pflicht

## 2. Tests

- [x] 2.1 `tests/bankDetailsStepUp.test.ts`: kein zweiter Faktor, veraltete und frische Bestätigung, unveränderter Wert, andere Felder, API-Schlüssel, Unterschrift
- [x] 2.2 Gegenprobe gegen den alten Stand: vier Tests schlagen dort fehl

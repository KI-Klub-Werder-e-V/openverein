## Why

Läuft die Sitzung der Verwaltung ab, während eine Seite offen ist, bleibt die Oberfläche stehen. Die Seite zeigt nur „Bitte melde Dich an.“, die Navigation bleibt sichtbar, und erst ein Neuladen führt zur Anmeldung. Danach muss die Seite von Hand wieder gesucht werden.

## What Changes

- Antwortet der Server auf eine Anfrage der Verwaltung mit „unauthorized“ (401), meldet die Oberfläche sofort ab und räumt die zwischengespeicherten Daten der Sitzung weg.
- Wer ohne Anmeldung auf einer internen Seite steht (Sitzung abgelaufen, Neuladen, Link aus einer Mail), kommt mit der Adresse der Seite als `/anmelden?zurueck=…` zur Anmeldung. Nach der Anmeldung geht es dort weiter. Das gilt ohne Frist.
- Die Anmeldeseite sagt in dem Fall: „Bitte melde Dich an. Danach geht es auf der Seite weiter, die Du geöffnet hattest.“
- Es zählt nur ein interner Pfad. Adressen mit zwei Schrägstrichen, Rückwärtsschrägstrich, Schema oder Steuerzeichen werden ignoriert, ebenso die Anmeldeseite selbst.
- Eine ausstehende Zustimmung für einen KI-Client (`?weiter=`) geht der Rückkehr vor.

Nicht enthalten: das Mitgliederportal (eigene Sitzung, eigener Fehlertyp), Uploads und PDF-Abrufe (sie gehen an `api()` vorbei), die Rückkehr über das Vereins-Konto (OIDC) und ungespeicherte Entwürfe, die beim Wechsel verloren gehen.

## Capabilities

### Modified Capabilities
- `auth`: Abgelaufene Sitzung führt direkt zur Anmeldung, mit Rückkehr.

## Impact

- `src/web/lib/api.ts`, `src/web/App.tsx`, `src/web/pages/Login.tsx`, `src/web/components/ConnectAgent.tsx` (`AfterSignIn`)
- `src/web/lib/returnTo.ts` (neu), `src/web/lib/returnTo.test.ts` (neu), `src/web/lib/unauthorized.test.ts` (neu), `e2e/88-session-expiry.spec.ts` (neu)
- Kein Eingriff am Server, keine Migration.

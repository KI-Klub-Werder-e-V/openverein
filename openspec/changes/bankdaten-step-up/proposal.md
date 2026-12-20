## Why

Die Bankverbindung des Vereins (IBAN, BIC, Bankname) und die Gläubiger-ID stehen auf jeder Rechnung, jedem GiroCode, jeder XRechnung und jedem Mahnschreiben. Wer sie ändert, bestimmt, wohin Mitglieder überweisen. Bisher reichte dafür das Schreibrecht auf die Einstellungen: kein zweiter Faktor, keine Bestätigung, und auch ein klassischer API-Schlüssel durfte es. Der PayPal-Zugang, die SEPA-Datei, API-Schlüssel und Rollen verlangen dagegen eine frische Bestätigung.

Die Einstellungen gehören nicht zu den Finanzmodulen. Deshalb konnte auch ein eingeladener Admin, der noch keinen zweiten Faktor eingerichtet hat, die Bankverbindung ändern.

Die hinterlegte Unterschrift des Vorstands steht auf den Zuwendungsbestätigungen und hat dasselbe Muster.

## What Changes

- `PATCH /organization`: Ändert sich dabei `iban`, `bic`, `bankName` oder `creditorId`, verlangt die Route eine Person mit frischer Bestätigung des zweiten Faktors (`requirePerson`, `requireStepUp`). Wer den Wert nur erneut speichert, wird nicht gefragt. Alle anderen Felder bleiben ohne Hürde.
- `POST` und `DELETE /organization/signature`: dasselbe.
- Klassische API-Schlüssel und Agenten ändern diese Felder nicht mehr; das geht nur im Browser.
- Ein Admin ohne eingerichteten zweiten Faktor bekommt `totp-required`.
- Die Oberfläche braucht keine Änderung: `api.ts` fängt `step-up-required` ab und wiederholt die Anfrage nach der Bestätigung.
- Die öffentliche Demo gilt als bestätigt und bleibt bedienbar.
- Kein Schema, keine Migration, keine neue Route.

## Capabilities

### Modified Capabilities
- `auth`: Step-up auch für die Bankverbindung und die Unterschrift des Vereins.

## Impact

- `src/server/routes/organization.ts`
- Tests: `tests/bankDetailsStepUp.test.ts`
- Wer die Bankverbindung heute per API-Schlüssel setzt, muss das künftig im Browser tun.

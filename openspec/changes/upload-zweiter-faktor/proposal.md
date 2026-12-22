## Why

Die Unterschrift des Vereins zu zeichnen oder hochzuladen verlangt einen frischen zweiten Faktor (`POST /organization/signature`, zehn Minuten). Die Oberfläche lädt über `uploadFile` hoch, und nur `api()` fängt die Antwort `step-up-required` ab, öffnet den Dialog „Kurz bestätigen“ (Code oder Passkey) und wiederholt die Anfrage. `uploadFile` reicht den Fehler nur weiter. Unter dem Zeichenfeld steht dann „Bitte bestätige mit Deinem Code aus der Authenticator-App.“, ohne Dialog. Wer nur einen Passkey hat, kommt nicht weiter, und beim Verlassen der Seite ist die gezeichnete Unterschrift weg (#274).

## What Changes

- `uploadFile` behandelt `step-up-required` wie `api()`: Dialog öffnen, nach der Bestätigung die Anfrage einmal wiederholen. Eine Datei lässt sich ohne Weiteres noch einmal senden.
- Bricht die Person die Bestätigung ab oder schlägt sie fehl, bleibt der Fehler wie bisher sichtbar und die gezeichnete Unterschrift im Feld.
- Ein Test sichert Wiederholung, Abbruch und das Ende nach genau einer Wiederholung.

Nicht enthalten: Änderungen am Server, an den Texten des Dialogs oder an anderen Uploads (sie verlangen keinen zweiten Faktor).

## Capabilities

### Modified Capabilities
- `auth`: Rückfrage zum zweiten Faktor auch beim Hochladen einer Datei.

## Impact

- `src/web/lib/api.ts` (`uploadFile`), `src/web/lib/api.test.ts` (neu)
- Keine Migration, keine neue Route.

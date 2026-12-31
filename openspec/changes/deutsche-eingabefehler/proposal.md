## Why

Fehlt bei einem Feld ein eigener Prüftext, zeigen Formulare den englischen Standardtext von zod, zum Beispiel „Invalid input: expected string, received null“ beim Erfassen einer Spende.

## What Changes

- Alle Eingabeprüfungen ohne eigenen Text melden sich auf Deutsch, in der API und in der Oberfläche.
- Grenzen für Beträge stehen in Euro statt in Cent.
- Eigene Texte einzelner Felder bleiben unverändert.
- Sammelmeldungen über einem Formular nennen gleiche Fehler nur einmal.

## Capabilities

### New Capabilities

### Modified Capabilities
- `api` nennt Feldfehler immer auf Deutsch.

## Impact

Zentrale Prüfmeldungen in `src/shared/validationMessages.ts`. Aufbau und Status der Fehlerantworten bleiben gleich, nur der Text in `errors[].message` ändert sich.

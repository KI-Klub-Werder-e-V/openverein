## Why

Wunsch #212: Bei Vorstandssitzungen kommen kurzfristig Themen dazu, vor einer Jahresversammlung gehen Anträge ein. Die Tagesordnung ließ sich in der Oberfläche nach dem Anlegen nicht mehr ändern, über die API nur bis zur Einladung und nur im Ganzen, wobei eingetragene Ergebnisse verloren gingen.

## What Changes

- `PUT /assemblies/:id/items` ersetzt die Tagesordnung in neuer Reihenfolge. Punkte mit `id` behalten Stimmen und Beschluss, neue kommen ohne `id`, fehlende werden entfernt. Das geht bis zum Abschluss.
- Nach der Einladung verlangt die Route `confirmAfterInvitation: true`. Die Bestätigung steht im Protokoll (Audit).
- Punkte mit eingetragenem Ergebnis lassen sich nicht entfernen, und ihre Abstimmung lässt sich nicht abwählen, bevor das Ergebnis geleert ist.
- Oberfläche: „Tagesordnung ändern“ in der Versammlung; Punkte hinzufügen, entfernen, verschieben, Abstimmung an- und abwählen. Dieselbe Bearbeitung beim Anlegen.

## Capabilities

### Modified Capabilities
- `communication`: Versammlungen.

## Impact

`src/shared/assemblies.ts`, `src/server/routes/assemblies.ts`, `src/web/pages/Assemblies.tsx`, Anleitung Kapitel 2. Keine Migration. `PUT /assemblies/:id` bleibt unverändert.

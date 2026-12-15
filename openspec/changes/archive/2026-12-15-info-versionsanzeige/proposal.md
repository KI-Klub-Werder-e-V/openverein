## Why

Wunsch #200: Wer OpenVerein selbst betreibt, sieht in der App weder die installierte Version noch, ob es eine neuere gibt.

## What Changes

- `GET /system/version`: installierte Version (aus `package.json`), Datum des letzten Updates (Baudatum der Weboberfläche) und der Befehl für das Update; bei mehreren Vereinen auf einer Installation ohne Befehl.
- `GET /system/latest-release`: fragt auf Knopfdruck GitHub nach der neuesten veröffentlichten Version, zehn Minuten zwischengespeichert.
- Neuer Reiter „Einstellungen → Info“. Aktualisiert wird weiter nur auf dem Server.

## Capabilities

### Modified Capabilities
- `platform`: Selbstbetrieb.

## Impact

`src/shared/system.ts`, `src/server/routes/system.ts`, `src/web/pages/settings/InstanceInfo.tsx`, Anleitung Kapitel 1, `docs/operations.md`. Keine Migration.

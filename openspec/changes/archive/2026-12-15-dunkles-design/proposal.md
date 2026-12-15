## Why

OpenVerein hat nur ein helles Design. Wer abends arbeitet oder sein Gerät dunkel eingestellt hat, wird geblendet (Tim, 15.12.2026).

## What Changes

- Dunkles Design für Verwaltung, Mitgliederportal, Anmeldeseiten und Aufnahmeformular. Es folgt der Systemeinstellung.
- Schalter in der Leiste, unter „Mehr“ und im Portal. Die Wahl bleibt auf dem Gerät, wie die eingeklappte Leiste; deshalb gibt es keine API-Route.
- Vereinsfarben gelten in beiden Designs; die Akzentfarbe wird im dunklen Design aufgehellt, soweit weiße Schrift darauf lesbar bleibt.
- Unterschriften, Logos, Ausdrucke und der eingebettete Kalender bleiben hell.

## Capabilities

### Modified Capabilities
- `platform`: Oberfläche.

## Impact

`src/web/styles/tokens.css`, `src/web/styles/app.css`, `src/web/lib/theme.ts`, `src/web/lib/branding.ts`, `src/web/public/theme.js`, Shell und Portal, `DESIGN.md`, Anleitung Kapitel 1. Keine Migration.

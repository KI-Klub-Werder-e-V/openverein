## Why

Der Austrittsgrund ließ sich nur beim Erfassen der Kündigung angeben. Bei importierten ehemaligen Mitgliedern fehlt er oft und war nicht nachzutragen (Issue #216).

## What Changes

- `PATCH /members/:id` nimmt `exitReason` an, sobald ein Austrittsdatum gesetzt ist. Leer entfernt den Grund.
- Im Mitglied steht „Austrittsgrund“ als eigene, direkt bearbeitbare Zeile.

## Capabilities

### Modified Capabilities
- `members`: Austrittsgrund nachträglich ändern.

## Impact

`src/shared/members.ts`, `src/server/routes/members.ts`, `src/web/components/MemberSheet.tsx`, Anleitung Kapitel 2. Keine Migration.

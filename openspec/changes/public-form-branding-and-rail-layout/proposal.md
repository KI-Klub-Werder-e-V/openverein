# Proposal

## Why

Das öffentliche Formular „Mitglied werden“ lädt Vereinsdaten, übernimmt aber nicht die Vereinsfarben. Dadurch weicht die Schaltfläche „Antrag abschicken“ von den primären Schaltflächen der Anwendung ab. Außerdem teilen sich Einstellungen, Hilfe und Abmelden einen festen horizontalen Bereich; mit dem zusätzlichen Hilfeeintrag kann Abmelden aus der Seitenleiste herausragen.

## What Changes

- Das öffentliche Mitgliedsantragsformular übernimmt die Vereinsfarben über dieselben Design-Tokens wie die übrige Anwendung.
- Die Einträge am Fuß der Desktop-Seitenleiste passen sich an die verfügbare Breite an; kein Eintrag läuft aus der Leiste heraus.
- Ergänzt gezielte Browser-Regressionstests für Vereinsfarben und die Fußnavigation.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `platform`: Öffentliche Formulare verwenden die Vereinsfarben; die Fußnavigation bleibt bei schmaler Seitenleiste vollständig erreichbar.

## Impact

Betroffen sind das öffentliche Mitgliedsantragsformular, die CSS-Regeln der Desktop-Seitenleiste, die Plattform-Spezifikation und gezielte Playwright-Tests. Es sind keine API-Änderungen oder neuen Abhängigkeiten erforderlich.

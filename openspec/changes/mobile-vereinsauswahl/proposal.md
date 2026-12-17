## Why

Bisher braucht jeder Verein eine eigene App mit fest eingebauter Adresse. Für eine App im Store ist das nicht tragbar: Apple lehnt gleiche Apps je Kunde ab (4.2.6) und nennt die eine App mit Auswahl als Weg. Außerdem brach der Android-Build ab (#204), ohne dass es jemand merkte, und die Debug-Builds zeigten auf eine Adresse, die es nicht gibt.

## What Changes

- Ohne `OPENVEREIN_URL` fragt die App beim ersten Start nach der Adresse des Vereins, prüft sie über `GET /api/v1/public/branding` und merkt sie sich. Mit `OPENVEREIN_URL` bleibt alles, wie es ist.
- Die Anmeldeseiten zeigen in dieser App „Anderen Verein wählen“.
- Antwortet der Server nicht, zeigt die App einen Hinweis mit „Noch einmal versuchen“ und „Anderen Verein wählen“.
- Die App enthält nur noch diese Seiten (`mobile/`), nicht mehr den ganzen Web-Build.
- GitHub baut beide Apps bei jeder Änderung an ihnen.

Keine neue API-Route, keine Migration.

## Impact

`mobile/`, `android/`, `ios/`, `capacitor.config.ts`, `src/web/components/AuthLayout.tsx`, `codemagic.yaml`, `.github/workflows/mobile.yml`, `docs/mobile.md`.

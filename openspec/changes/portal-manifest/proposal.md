## Why

Wer das Mitgliederportal auf dem Telefon installiert, findet es danach als **„Verein"** auf dem Startbildschirm. Der Name steht fest in `src/web/public/portal.webmanifest` (`short_name`), gilt für alle Vereine gleich und sagt nichts darüber, welcher Verein das ist. Wer in zwei Vereinen ist, hat zweimal „Verein" nebeneinander.

Die Daten dafür liegen bereit: `GET /api/v1/public/branding` liefert ohne Anmeldung `name`, `portalName` und beide Vereinsfarben, und die Kopfzeile des Portals zeigt längst `portalName || club.name`.

## What Changes

- **Das Manifest kommt vom Server.** Neue Route `GET /api/v1/public/portal.webmanifest` mit `portalName || name` als Name, der Hauptfarbe als `theme_color` und unverändertem `start_url`/`scope` (`/portal`). Die statische Datei entfällt; `Portal.tsx` verweist auf die Route.
- **Der Reitertitel fällt auf den Vereinsnamen zurück.** `useTitle.ts` nimmt heute `portalName ?? 'OpenVerein'` und übergeht den bekannten Vereinsnamen; künftig `portalName ?? name ?? 'OpenVerein'`, wie es `AuthLayout.tsx` schon tut.

Nicht Teil dieses Slices:

- **Symbole.** Im Manifest steht weiter nur `favicon.svg`. iOS zeigt bei einem SVG laut WebKit-Fehler gar kein Symbol; dafür braucht es PNGs in 192 und 512 Pixeln, und ein Vereinslogo müsste serverseitig gerastert werden. Eigener Slice.
- **Logo im Manifest**, aus demselben Grund.

## Capabilities

### Modified Capabilities

- `portal`: Das Manifest des Mitgliederportals trägt den Namen und die Farbe des Vereins statt fester Werte.

## Impact

- Neue Route in `src/server/routes/organization.ts`, neben `/public/branding`, mit demselben Mandanten- und Demo-Verhalten und `application/manifest+json`.
- `src/web/public/portal.webmanifest` entfällt, `src/web/portal/Portal.tsx` verweist auf die Route.
- `src/web/lib/useTitle.ts`: Rückfall auf den Vereinsnamen.
- Auf dem Startbildschirm installierte Portale behalten ihren alten Namen, bis sie neu installiert werden — das Betriebssystem friert ihn beim Installieren ein.

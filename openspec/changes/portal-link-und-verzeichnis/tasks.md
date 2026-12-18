## 1. Anmeldung per Link

- [x] 1.1 e2e-Test (`e2e/07-portal.spec.ts`): fremder Link füllt nur das Formular aus; eigener Link (Code in diesem Browser angefordert, Einstellung an) meldet an
- [x] 1.2 `GET /portal/config` mit `magicLink`
- [x] 1.3 Portal: beim Anfordern des Codes Markierung je Adresse in `localStorage`; automatisch absenden nur mit Markierung und eingeschalteter Einstellung

## 2. Mitgliederverzeichnis

- [x] 2.1 Vitest (`tests/portal.test.ts`): Agenten-Token bekommt 403 `person-required`, `/portal/me` meldet `directory: false`
- [x] 2.2 Vitest: natürliche Person ohne Geburtsdatum fehlt, Organisation erscheint
- [x] 2.3 `routes/portal.ts`: Tokens abweisen, Personen ohne Geburtsdatum herauslassen; bestehende Tests (`tests/portal.test.ts`, `e2e/76-portal-directory.spec.ts`) mit Geburtsdatum

## Why

Eine Prüfung hat drei Lücken im Mitgliederportal gefunden. Die Anmeldeseite meldete jeden an, der einen Link mit `auto=1` öffnete; ein Angreifer konnte so einem Mitglied seinen eigenen Link schicken und es unbemerkt in seinem Portalkonto anmelden (Login-CSRF). Das Mitgliederverzeichnis war mit einem Agenten-Token lesbar, sodass Daten anderer Mitglieder an eine fremde KI gingen. Und Kinder ohne eingetragenes Geburtsdatum erschienen im Verzeichnis.

## What Changes

- Neu: `GET /api/v1/portal/config` (öffentlich) sagt der Anmeldeseite, ob der Verein „Anmeldung direkt über den Link“ eingeschaltet hat.
- Fordert ein Mitglied im Portal einen Code an, merkt sich der Browser diese Adresse. Die Anmeldeseite sendet den Code aus dem Link nur dann selbst ab, wenn diese Markierung für die Adresse des Links vorliegt und der Verein die Einstellung eingeschaltet hat; `auto=1` im Link allein reicht nicht mehr. Sonst ist das Formular ausgefüllt, und das Mitglied klickt auf „Anmelden“.
- `GET /portal/directory` lehnt Agenten-Tokens mit 403 `person-required` ab; `GET /portal/me` meldet für Tokens `directory: false`.
- Natürliche Personen ohne Geburtsdatum erscheinen nicht im Verzeichnis; Organisationen weiterhin.

## Capabilities

### Modified Capabilities
- `auth`: Anmeldung direkt über den Link nur im Browser, der den Code angefordert hat.
- `member-portal`: Verzeichnis nicht über Agenten-Tokens, ohne Personen ohne Geburtsdatum.

## Impact

Geändert: `src/server/routes/portal.ts`, `src/web/portal/Portal.tsx`, `tests/portal.test.ts`, `e2e/07-portal.spec.ts`, `e2e/76-portal-directory.spec.ts`. Keine Migration, keine neue Abhängigkeit. Öffnet ein Mitglied den Link in einem anderen Browser als dem, in dem es den Code angefordert hat (etwa in der Mail-App), klickt es einmal auf „Anmelden“.

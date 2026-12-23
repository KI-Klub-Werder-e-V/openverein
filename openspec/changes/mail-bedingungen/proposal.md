## Why

Der Hinweis „Du kannst Deine Bankverbindung im Portal selbst ändern“ passt nur zu Mitgliedern, denen der Verein das im Portal erlaubt. Heute ist ein Mailtext für alle gleich. Der Verein muss dann auf den Hinweis verzichten oder Mitgliedern etwas versprechen, das sie nicht dürfen.

## What Changes

- Mailtexte (Vorlagen, Systemtexte, Rundmails) können Blöcke enthalten: `{{#wenn portal_bank}} … {{#sonst}} … {{/wenn}}`. Der Teil nach `{{#sonst}}` ist freiwillig und darf leer sein oder eigenen Text mit Platzhaltern tragen.
- Es gibt 13 Bedingungen: `portal` (die Person kann sich im Portal anmelden) und je eine pro Portal-Funktion (`portal_daten`, `portal_profil`, `portal_bank`, `portal_rechnungen`, `portal_mandat`, `portal_dokumente`, `portal_auslagen`, `portal_termine`, `portal_agenten`, `portal_kuendigen`, `portal_kontakt`, `portal_verzeichnis`).
- Geprüft wird nur die Person, die die Mail bekommt, nach ihrer E-Mail-Adresse (wie bei der Portal-Anmeldung): Vereinsschalter und Gruppenregeln der eigenen Mitgliedschaft. Wer nur als Zahler:in eines Haushalts Zugang hat, bekommt die Vereinsschalter. Ohne Zugang oder ohne bekannte Mitgliedschaft gilt jede Bedingung als nicht erfüllt.
- Beim Speichern werden Fehler abgelehnt (offener Block, unbekannte Bedingung, Verschachtelung, mehrfaches `{{#sonst}}`, bei formatierten Texten Blöcke, die Markup zerschneiden). Im Betreff gibt es keine Bedingungen.
- Im Editor fügt „Bedingung einfügen …“ ein fertiges Gerüst ein. Die Vorschau zeigt, was die gewählte Person bekäme.
- Die mitgelieferten Texte „SEPA-Mandat bestätigt“ und „Vorabankündigung“ bekommen den Portal-Hinweis. Vereine mit eigenem Text behalten ihren.

Nicht enthalten: Verschachtelung, Bedingungen über Mitgliedsdaten (Status, Beitrag, Gruppen), Bedingungen im Betreff.

## Capabilities

### Modified Capabilities
- `communication`: bedingte Textblöcke mit Sonst-Zweig in Mailtexten.

## Impact

- `src/shared/mail.ts`, `src/server/mail/conditions.ts` (neu), `render.ts`, `worker.ts`, `system.ts`, `routes/messages.ts`
- `src/web/components/MailEditor.tsx`
- `tests/mailConditions.test.ts`, `src/shared/mail.test.ts`, `e2e/89-mail-conditions.spec.ts`
- Anleitung 02, Abschnitt 5.2. Keine Migration, keine neue Route.

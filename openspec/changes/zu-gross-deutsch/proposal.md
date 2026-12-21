## Warum

Die Reviews zu #248 fanden zwei Lücken:

- Zu große Uploads und Anfragen lehnt Fastify ab, bevor die Route läuft, mit der englischen Meldung „Request body is too large“. Die deutschen Prüfungen in den Routen kamen nie zum Zug.
- Die Hilfe in der App las nur einstellige Kapitelnummern (`0N-…md`). Ein Kapitel 10 wäre still verschwunden.

## Was sich ändert

- Eine zu große Anfrage antwortet mit 413 und deutschem Titel: „Die Datei ist zu groß.“ bei Dateien, sonst „Die Anfrage ist zu groß.“, jeweils mit einem Hinweis, was zu tun ist.
- Die nie erreichten Größenprüfungen in `portal.ts` entfallen. Die Rückfallmeldung im Browser sagt „Die Datei ist zu groß.“ statt der falschen „größer als 20 MB“.
- Hilfe und `npm run docs` nehmen Kapitel mit beliebig vielen Ziffern, in Zahlenreihenfolge. `docs:check` prüft, dass die Kapiteltabelle jedes Kapitel nennt.
- Kapitel 8 der Anleitung nennt die neuen Meldungen.

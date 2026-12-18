## 1. Anleitung in HTML übersetzen

- [ ] 1.1 `scripts/anleitung.ts`: Kapitel einlesen, Anker aus den Abschnittsnummern, Links zwischen Kapiteln und in den Quellcode umschreiben
- [ ] 1.2 Vite-Plugin: Middleware im Entwicklungsserver, Dateien unter `dist/web/anleitung/` beim Bauen
- [ ] 1.3 `marked` als devDependency aufnehmen

## 2. Oberfläche

- [ ] 2.1 `src/web/lib/help.ts`: Zuordnung Route → Kapitel und Anker
- [ ] 2.2 `src/web/pages/Help.tsx`: Kapitelwahl, Abschnittsliste, Inhalt, Sprung zum Anker
- [ ] 2.3 Route `/hilfe` und `/hilfe/:kapitel` in `App.tsx`
- [ ] 2.4 Drei Einstiege in `Shell.tsx`: Menüfuß, Kopfzeile, Befehlspalette
- [ ] 2.5 Stile in `app.css` (Tokens, lesbare Zeilenlänge, Tabellen)

## 3. Tests

- [ ] 3.1 `tests/anleitung.test.ts`: Anker aus Abschnittsnummern, umgeschriebene Links, jeder hinterlegte Anker kommt in seinem Kapitel wirklich vor
- [ ] 3.2 `e2e/78-hilfe.spec.ts`: Hilfe aus dem Beitragslauf landet im richtigen Abschnitt; Kapitelwechsel; Befehlspalette
- [ ] 3.3 `npm run typecheck`, `npm run lint`, `npm test`, Barrierefreiheit über `20-a11y`

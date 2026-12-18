## Why

`docs/anleitung/` ist mit über 3.000 Zeilen in sechs Kapiteln so geschrieben, dass sie jeden Klickweg und jede Beschriftung genau benennt — und sie ist aus der App heraus **nicht erreichbar**. `grep -ri hilfe src/web/` findet keinen einzigen Treffer; der einzige externe Link der Oberfläche führt aufs GitHub-Projekt. Wer vor dem ersten Beitragslauf oder dem ersten SEPA-Einzug steht, müsste wissen, dass es die Anleitung gibt, und sie auf GitHub suchen.

Das hat noch eine zweite Folge: Weil niemand die Anleitung neben der App liest, fällt es nicht auf, wenn sie veraltet. Beim Prüfen der Zuordnung Seite ↔ Kapitel standen in Kapitel 4 fünf Funktionen als fehlend, die es längst gibt.

## What Changes

- Neue Seite **`/hilfe`** in der Verwaltung mit den sechs Kapiteln der Anleitung, gerendert aus `docs/anleitung/*.md`. `/hilfe/:kapitel` öffnet ein Kapitel, `?zu=<anker>` springt zu einem Abschnitt.
- **Seitenbezogen:** Jeder Menüpunkt hat einen Kapitelabschnitt hinterlegt (`src/web/lib/help.ts`). Der Knopf „Hilfe“ öffnet nicht das Inhaltsverzeichnis, sondern den Abschnitt zur Seite, auf der Du gerade bist. Für Seiten ohne eigenen Abschnitt öffnet er das Kapitel.
- **Drei Wege hinein:** Eintrag „Hilfe“ im Fuß der Menüleiste neben „Einstellungen“, ein Fragezeichen in der Kopfzeile (dort, wo auf dem Handy schon die Lupe steht), und der Befehl „Hilfe zu dieser Seite“ in der Befehlspalette (Strg+K).
- **Erzeugt beim Bauen, nicht zur Laufzeit:** Ein Vite-Plugin macht aus den Kapiteln HTML-Dateien unter `dist/web/anleitung/`. Im Entwicklungsserver liefert dasselbe Plugin sie aus einer Middleware, immer frisch aus der Datei. Der Server bekommt keine neue Route; `@fastify/static` liefert die Dateien aus. Das Produktionsabbild enthält `docs/` nicht — deshalb beim Bauen und nicht beim Lesen.
- Überschriften bekommen ihre Abschnittsnummer als Anker (`## 4.5 …` → `id="4-5"`), damit die Zuordnung Seite → Abschnitt stabil bleibt und nicht an der Formulierung der Überschrift hängt.
- Links zwischen den Kapiteln (`04-bank-und-sepa.md#...`) werden auf die App-Adressen umgeschrieben, Links in den Rest des Repos (`../operations.md`) auf GitHub.

Nicht enthalten: eine Volltextsuche in der Hilfe (die Befehlspalette springt nur in Abschnitte), Hilfe im Mitgliederportal, Erklärungen an einzelnen Feldern, und das Nachtragen der Abschnitte, die es in der Anleitung noch nicht gibt (Übersicht, Protokoll in Kapitel 1, Bestandserhebung/Ehrungen/Arbeitsstunden einzeln).

## Capabilities

### Modified Capabilities
- `platform`: Die App-Shell enthält eine Hilfe, die die mitgelieferte Anleitung seitenbezogen öffnet.

## Impact

Keine Migration, keine neue API-Route, keine neue Laufzeit-Abhängigkeit. Neu: `scripts/anleitung.ts` (Markdown → HTML), `src/web/pages/Help.tsx`, `src/web/lib/help.ts`, Abschnitt in `src/web/styles/app.css`, `e2e/78-hilfe.spec.ts`, `tests/anleitung.test.ts`. Geändert: `vite.config.ts` (Plugin), `src/web/App.tsx` (Route), `src/web/components/Shell.tsx` (drei Einstiege), `package.json` (`marked` als devDependency — nur beim Bauen, nie im Browser-Bündel).

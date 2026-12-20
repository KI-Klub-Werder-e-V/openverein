## Warum

Tim hat am 19.12.2026 die Dokumentation von Postiz untersucht. Drei Dinge machen sie für KI-Assistenten gut lesbar: ein Index `llms.txt`, eine Seite mit den Begriffen (App und API nennen dieselbe Sache verschieden) und eine Seite mit allen Grenzen samt Fehlermeldung. Dazu eine Liste der MCP-Werkzeuge mit Eingaben und Wirkung.

OpenVerein hatte davon nur die Anleitung in einer Datei, und die war nicht im Repository: README und Anleitung verlinkten `openverein-komplett.md` ins Leere.

Entscheidung (Tim, 20.12.2026): OpenVerein bekommt das zuerst, danach wird es der Standard für openHACCP und die anderen offenen Werkzeuge (Skill `oss-launch`).

## Was sich ändert

- Neue Kapitel der Anleitung: 7 „Begriffe“ (App ↔ API, Status, Sphären, Rechte, Regeln der API, was OpenVerein nicht macht) und 8 „Grenzen und Fehlermeldungen“ (jede feste Grenze, Meldung im Wortlaut, was tun).
- Kapitel 9 „Werkzeuge“ wird aus dem Code erzeugt: alle Operationen, die der MCP-Server anbietet, je Bereich mit Aufruf, Zweck, ob sie ändern, und Pflichtangaben.
- `npm run docs` (ersetzt `docs:komplett`) schreibt Kapitel 9, `openverein-komplett.md` und `llms.txt` im Hauptordner. `npm run docs:check` schreibt nichts und schlägt fehl, wenn eine Datei veraltet ist. Der CI-Lauf prüft das.
- `openverein-komplett.md` liegt jetzt im Repository.

## Bewusst nicht

- Kein `llms.txt` und kein KI-Opt-in auf den Installationen der Vereine: Sie enthalten Mitgliederdaten hinter einer Anmeldung.
- Kein Mintlify, kein `.well-known`-Skill-Index, kein MCP-Server für die Doku. GitHub ist die öffentliche Doku.
- Kapitel 9 nennt keine Antwortschemas. Die stehen in `/api/docs` jeder Installation.

## Folgen

- Die Hilfe in der App zeigt die Kapitel 7 bis 9 mit.
- Wer eine Route ändert oder ein Kapitel bearbeitet, muss `npm run docs` laufen lassen, sonst schlägt CI fehl.

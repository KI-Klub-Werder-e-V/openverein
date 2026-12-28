## ADDED Requirements

### Requirement: Dokumentation für KI-Assistenten aus dem Code
Das Repository MUSS (SHALL) im Hauptordner eine `llms.txt` nach llmstxt.org enthalten, die jedes Kapitel der Anleitung mit Link und einem Satz nennt, und die ganze Anleitung in einer Datei `docs/anleitung/openverein-komplett.md`. Die Anleitung MUSS ein Kapitel mit den Begriffen (Wort der App neben dem Namen in der API), ein Kapitel mit den Grenzen samt Fehlermeldung im Wortlaut und ein aus dem Code erzeugtes Kapitel mit allen Operationen des MCP-Servers enthalten. `npm run docs:check` MUSS fehlschlagen, wenn eine erzeugte Datei nicht zum Code oder zu den Kapiteln passt, und der CI-Lauf MUSS es ausführen.

#### Scenario: Neue Route ohne neue Doku
- **WHEN** jemand eine Route hinzufügt und `npm run docs` nicht ausführt
- **THEN** schlägt `npm run docs:check` im CI fehl und nennt `docs/anleitung/09-werkzeuge.md` und `openverein-komplett.md` als veraltet

#### Scenario: KI liest den Index
- **WHEN** ein KI-Assistent `llms.txt` aus dem Repository liest
- **THEN** findet er jedes Kapitel der Anleitung mit einem Link auf die Markdown-Datei und einem Satz zum Inhalt

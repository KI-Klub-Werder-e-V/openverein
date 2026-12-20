## ADDED Requirements

### Requirement: Mitgelieferte Anleitung in der App
Das System MUSS (SHALL) die Kapitel aus `docs/anleitung/` in der Verwaltung unter `/hilfe` anzeigen. Die Kapitel MÜSSEN beim Bauen des Web-Clients zu statischen Dateien werden, damit sie ohne `docs/` im Produktionsabbild und ohne eine eigene Route des Servers ausgeliefert werden.

#### Scenario: Kapitel lesen
- **WHEN** eine angemeldete Person „Hilfe“ öffnet und Kapitel 4 wählt
- **THEN** steht dort der Text aus `docs/anleitung/04-bank-und-sepa.md` mit Überschriften, Tabellen und Listen

#### Scenario: Ohne docs im Abbild
- **WHEN** der Server aus einem Abbild läuft, das `docs/` nicht enthält
- **THEN** ist die Hilfe trotzdem vollständig vorhanden

### Requirement: Stabile Anker und umgeschriebene Links
Überschriften mit Abschnittsnummer MÜSSEN (SHALL) diese Nummer als Anker tragen (`## 4.5 …` wird zu `id="4-5"`), damit Verweise nicht an der Formulierung der Überschrift hängen. Links zwischen Kapiteln MÜSSEN auf Adressen innerhalb der App zeigen, Links auf andere Dateien des Projekts auf deren Stelle im Quellcode.

#### Scenario: Verweis zwischen Kapiteln
- **WHEN** in Kapitel 2 ein Link auf `03-beitraege-und-rechnungen.md` steht
- **THEN** führt er in der Hilfe auf Kapitel 3 und verlässt die App nicht

#### Scenario: Verweis in den Quellcode
- **WHEN** in Kapitel 1 ein Link auf `../operations.md` steht
- **THEN** führt er auf diese Datei im Quellcode des Projekts

### Requirement: Hilfe zur aktuellen Seite
Das System MUSS (SHALL) zu jedem Menüpunkt einen Abschnitt der Anleitung hinterlegen und beim Aufruf der Hilfe den Abschnitt zur aktuellen Seite öffnen statt des Inhaltsverzeichnisses. Für eine Seite ohne eigenen Abschnitt MUSS das zugehörige Kapitel öffnen. Die Hilfe MUSS über den Fuß der Menüleiste, die Kopfzeile und die Befehlspalette erreichbar sein.

#### Scenario: Hilfe aus dem Beitragslauf
- **WHEN** eine Person auf `/beitraege/laeufe` die Hilfe öffnet
- **THEN** steht sie im Abschnitt über den Beitragslauf, nicht am Anfang der Anleitung

#### Scenario: Seite ohne eigenen Abschnitt
- **WHEN** eine Person die Hilfe auf einer Seite öffnet, für die kein Abschnitt hinterlegt ist
- **THEN** öffnet das Kapitel, zu dem die Seite gehört

#### Scenario: Über die Befehlspalette
- **WHEN** eine Person Strg+K drückt und „Hilfe“ tippt
- **THEN** steht „Hilfe zu dieser Seite“ in den Treffern und führt zum Abschnitt der aktuellen Seite

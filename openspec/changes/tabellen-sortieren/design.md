## Context
47 HTML-Tabellen nutzen gemeinsame CSS-Klassen. Drei laden per Cursor nach. Die Beitragsvorschau begrenzt die Ausgabe lokal.

## Goals / Non-Goals
Ansicht sortieren, ohne Quelldaten, Berechtigungen, Filter, Exporte oder gespeicherte Ansichten zu ändern. Laufende Salden und feste Belegpositionen bleiben in ihrer fachlichen Reihenfolge.

## Decisions
Jede Tabelle verwaltet ihre eigene Auswahl. Native Buttons bedienen die Köpfe. Die lokale Sortierung liest unverfälschte Werte vor der Darstellung, berechnet den Schlüssel einmal pro Zeile und lässt Gleichstände stabil. Ordner und Dateien bleiben getrennt. Die Vorschau bewegt Mitglieder mit ihren Positionen gemeinsam. Summen bleiben an ihrem Platz.
Die API sortiert vor LIMIT mit erlaubten Schlüsseln, sichtbaren Werten und eindeutiger ID. Der Sortierzustand ist Teil des Abfrageschlüssels. Ohne Sortierangabe bleiben die bisherigen Cursor gültig.

## Risks / Trade-offs
Maskierte IBANs sind kein geeigneter Sortierschlüssel. Feste Ausschnitte ohne Nachladen (etwa die jüngsten Nachrichten) behalten ihren Umfang. Gleichzeitige Änderungen können bei Offset-Paginierung Treffer verschieben.

## Tabelleninventar

| Bereich | Sortierbare Tabellen |
| --- | --- |
| Mitglieder | Mitglieder, Anträge, Gruppen, Haushalte, Profile, Bestandserhebung, Arbeitsstunden, Führungszeugnisse |
| Verwaltung | Inventar, Dokumente, gesendete E-Mails |
| Beiträge | Beitragsarten, Beitragsläufe, Vorschau |
| Rechnungen | Rechnungen, Mahnvorschlag, Artikel, Angebote |
| Bank | Bankkonten, offene Posten, Einzüge, Posten eines Einzugs |
| Buchhaltung | Journal, Ergebnis nach Sphären und Konten, Kontenplan, Steuersätze, Buchungen im Probelauf, Haushaltsplan, Belege, Pauschalen, Spenden, Zuwendungsbestätigungen |
| Einstellungen | API-Schlüssel, Protokoll, eigene Felder, Zuordnung der Beitragsarten, Spaltenzuordnung, Kontrollsummen, Aufbewahrungsfristen, zur Löschung fällige Mitglieder, Rollen, Zugänge |

Kontoauszug und Kassenbuch zeigen laufende Salden. Rechnungspositionen und Buchungszeilen folgen dem jeweiligen Beleg. Diese vier Tabellen behalten die fachliche Reihenfolge. Aktions- und Auswahlspalten, Eingabesteuerungen für die Importzuordnung, reine Fortschrittsgrafiken, maskierte IBANs, gesperrte Finanzfelder und die je nach Berechtigung gekürzten Protokolldetails erhalten keinen Sortierknopf.

Für die Beitragsvorschau gelten die erste Position und die Summe der Positionen pro Mitglied als Schlüssel. Im Dokumentenbereich stehen Ordner weiterhin vor Dateien. Bei der Bestandserhebung bleibt die Vereinszeile an ihrer bisherigen Position.

Die serverseitige Textsortierung verwendet einen Vergleichsschlüssel für deutsche Umlaute und ß ohne ICU. Gleichwertige Schlüssel lassen den stabilen ID-Tiebreaker greifen.

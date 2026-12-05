## Why

Um „Wie steht der Verein da?“ zu beantworten, muss man heute durch mehrere Listen und Reports klicken (Bestand, Beiträge, offene Posten, Anträge, Jubiläen). Die Startseite („Übersicht“, `Overview.tsx`) zeigt zwar schon ein paar Mitgliederzahlen und offene Aufgaben, aber keine Entwicklung über die Zeit, keine Alters-/Abteilungsstruktur und keinen Finanzüberblick. Census- und Honours-Report liefern bereits Teil-Aggregate; ihnen fehlt die zusammenführende, sichtbare Ebene auf der Startseite.

## What Changes

Die Kennzahlen werden **als zusätzliche Abschnitte in die bestehende Übersicht** eingehängt (`Overview.tsx`) — keine neue Seite, die **Mitgliederansicht bleibt unangetastet**. Die Übersicht hat schon eine pro-Zugang sortier- und ausblendbare Abschnitts-Registry (`OVERVIEW_SECTIONS` in `shared/auth.ts`, Button „Übersicht anpassen“); neue Abschnitte landen damit automatisch im Anpassen-Dialog.

- **Entwicklung und Struktur** (`insights`) – direkt **unter „Mitglieder in Zahlen“**: Verlaufskurve der aktiven Mitglieder über die **letzten 24 Monate** plus Netto-Zeile (Server-Parameter `months`, Default 24, später leicht wählbar), dazu Altersstruktur + Durchschnittsalter, Geschlechterverteilung und Verteilung nach Abteilung (nutzt die Census-Logik). Die Einzelzahlen (aktive Mitglieder, Eintritte/Austritte) stehen im Abschnitt „Mitglieder in Zahlen“ und werden in der Kurve nicht gedoppelt.
- **Finanzen** (`finance`) – jährliches Beitrags-Soll, beitragspflichtig/-frei, Außenstände samt Anzahl säumiger Mitglieder, Zahlungsart-Mix, Spendenvolumen, EÜR-Kurzblick (Einnahmen/Ausgaben/Saldo lfd. Jahr). **Nur sichtbar und geladen mit dem Recht `fees:read`** (mit der Finanz-2FA-Pflicht, bewusst strenger als der Beitragspflicht-Filter).
- **Aufgaben** (`todos`) – klickbare „Kümmer-dich“-Kacheln: offene Aufnahmeanträge, Online-Anträge, säumige Beiträge, Lastschrift ohne gültiges Mandat, Mitglieder ohne E-Mail. Jede Kachel verlinkt in die vorhandene gefilterte Mitgliederliste.

Weitere Festlegungen:

- Jeder Abschnitt ist eine eigene Komponente mit eigenem, verzögertem Datenabruf (Muster wie `MyTasks`/`ChangeInbox` heute); der Finanzblock lädt nur bei vorhandenem Recht.
- Alle Mitgliederzahlen liegen im Sicht-Scope des Zugangs (Abteilungsleitung sieht nur die eigene Abteilung), mit derselben Logik wie die Mitgliederliste.
- Die Abschnitte zeigen nur Aggregate, keine personenbezogenen Einzeldaten; Details erreicht man über die bestehenden, berechtigungsgefilterten Listen.
- Diagramme als kleine Inline-SVG (keine neue Abhängigkeit), dark-mode- und barrierefrei (Titel/`aria-label`, Zahlen zusätzlich als Text).

## Capabilities

### Added Capabilities

- `dashboard`: aggregierte Vereinskennzahlen als Abschnitte der Übersicht (Entwicklung + Struktur unter den Mitgliederzahlen, Finanzen, Aufgaben-Kacheln), rechte- und scope-abhängig.

## Impact

Keine Migration, kein neues Datenmodell, keine neue Abhängigkeit — nur lesende Aggregat-Queries über ohnehin indizierte Spalten.

- Neue, fokussierte Endpunkte in `src/server/routes/reports.ts`, je im Actor-Scope und mit `fees:read`-Gate am Finanzteil: `GET /reports/dashboard/membership?months=24` (Zeitreihe, Altersstruktur, Abteilungsverteilung), `GET /reports/dashboard/finance` (Finanzblock), `GET /reports/dashboard/todos` (Kachel-Zähler `{label, count, filter}`).
- `shared/auth.ts`: `OVERVIEW_SECTIONS` um `insights` (direkt nach `figures`), `finance` und `todos` erweitert (Layout-Obergrenze von 20 Abschnitten bleibt eingehalten).
- `src/web/pages/Overview.tsx`: Abschnitte `insights` (Entwicklung + Struktur, unter „Mitglieder in Zahlen“), `finance` (nur bei Beitragsrecht) und `todos` (verlinken gefiltert). Die Mitgliederansicht (`Members.tsx`) wird nicht verändert.
- Neue Datei `src/web/components/Charts.tsx`: Inline-SVG `TrendLine`/`Donut`, HTML-`BarList`, Styling über `tokens.css`.
- Wiederverwendung vorhandener Bausteine: Census-Altersgruppen, offener Saldo, Beitrags-Soll analog zum Beitragspflicht-Filter, Spenden, Ledger-EÜR.
- Leistungsziel wie die Mitgliederliste: Übersicht eines Vereins mit 2.000 Mitgliedern in unter 500 ms Serverzeit.

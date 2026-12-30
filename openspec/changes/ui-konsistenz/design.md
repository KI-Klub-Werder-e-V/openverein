# Design

## Context

DESIGN.md, die Tokens und app.css legen die Gestaltung fest. Mehrere Fachseiten wiederholen JSX für gleiche Bedienelemente.

## Goals / Non-Goals

Gleiche Bedienung bei gleicher Aufgabe. Portalnavigation, AuthLayout, Kalender-Widget, Befehlspalette, Sicherheitsdialog und native Startseite behalten ihren eigenen Aufbau.

## Decisions

- PageHead erhält eine h2-Variante für Unterseiten. Anlegen und Nachladen bündeln jeweils Symbol bzw. Ladeverhalten. Die übrigen Buttons behalten die gemeinsame CSS-Basis.
- Field und MoneyField teilen die Ausgabe der aktiven Meldung. Native Felder behalten ihre Formulardaten.
- Scrollbare Reiter erhalten einen innen liegenden Fokus. Tabellen bleiben lokal scrollbar. Touchgeräte zeigen Aktionen dauerhaft.

## Risks / Trade-offs

Geteilte Selektoren können kompakte Werkzeuge, Menüs und lange Beschriftungen beeinflussen. Bei mehreren Breiten prüfen und bewusste Sondergrößen erhalten.

## Bestandsaufnahme auf 907a675

- 88 Pfaddeklarationen in App.tsx einschließlich dynamischer Routen und Weiterleitungen. Geprüft wurden Seiten, Einstellungen, Portal, gemeinsame Komponenten, App-Styles, Tokens und die separate mobile Startoberfläche.
- Sieben h2-Köpfe in Einstellungen und Bank wiederholen PageHead. 13 primäre Plus-Aktionen und vier Nachladeaktionen sind separat geschrieben.
- Zehn einfache leere Listen verwenden einen Absatz ohne Abstände. Umfangreiche Leerzustände haben bereits eine eigene Gestaltung. SortTable und einfache Tabellen verwenden denselben Tabellenstil.
- Fehler außerhalb von .field bleiben ohne Fehlerstil. Auswahlfelder und Textbereiche erhalten keinen Fehlerrand. Field verweist bei einem Fehler zusätzlich auf den ausgeblendeten Hinweis.
- Menüstile sind doppelt definiert. Reiter können den Fokusring abschneiden. Zeilenaktionen und Aktionen im Mitgliedschaftsverlauf hängen von Hover ab.
- Die Webanwendung verwendet Sheet für Details, JobTray für Auftragsfortschritt und eigene Klassen für Status, Gruppenfarbe und Metadaten. Diese Funktionen bleiben getrennt. Native Titelhinweise ergänzen sichtbare oder zugängliche Beschriftungen.

## Browserprüfung

Beim ersten Scan mit lokalem Testverein überschritten fünf Ansichten die verfügbare Breite. Die Werte zeigen den horizontalen Überlauf des Dokuments in CSS-Pixeln.

| Ansicht | 320 px vorher | 360 px vorher | Ursache |
| --- | ---: | ---: | --- |
| Vereinseinstellungen | 220 | 180 | Zweispaltige Faktenliste mit Inline-Bearbeitung |
| Aufnahme-Einstellungen | 75 | 35 | Auswahl in einer zu engen Wertespalte |
| Führungszeugnisse, Einstellungen | 26 | 0 | Auswahl und Text neben langer Beschriftung |
| Kommunikation | 61 | 21 | Mindestbreite des Rasters im E-Mail-Editor |
| Hilfe, Kapitel 4 | 170 | 130 | Tabellenbreite im Artikel vergrößerte das Raster |

Nach der Korrektur zeigten 62 Ansichten der Verwaltung bei 320, 360, 768, 920 und 1280 Pixeln keinen Überlauf von Dokument, Hauptinhalt oder geöffnetem Sheet-Körper und -Fuß über die Messtoleranz von einem Pixel hinaus. Die Stichprobe umfasste statische Verwaltungsrouten, die Mitgliedsanlage und ein Hilfekapitel. Breite Tabellen und Reiter dürfen intern scrollen. Die fünf betroffenen Seiten bleiben als Regressionstest in e2e/ui-consistency.spec.ts.

Die Prüfung erfasst keine vollständige Matrix aus Berechtigungen, Datenbeständen und Dialogzuständen. Als nächste Stichprobe eignen sich besonders lange Vereinsnamen, individuelle Akzentfarben und das angemeldete Portal auf echten Mobilgeräten.

Mit bereits angelegtem Aufnahmeformular kam ein weiterer Fall hinzu. Die lange URL neben der Bearbeiten-Aktion verursachte 53 Pixel Überlauf bei 320 Pixeln. Listenlinks und Namen dürfen deshalb auch innerhalb langer Wörter umbrechen. Der Regressionstest ergänzt die tatsächliche Liste um einen langen Testlink.

## Wiederverwendung

25 Anlegeaktionen nutzen CreateButton. Sieben Unterseitenköpfe verwenden PageHead mit zweiter Überschriftenebene. Elf Tabellen zeigen LoadingRows, vier Listen verwenden LoadMore. Fehlerzuordnung und Hinweistexte teilen sich fieldFeedback. Der vorhandene Menü-Hook berücksichtigt beim Öffnen auch den linken und rechten Fensterrand.

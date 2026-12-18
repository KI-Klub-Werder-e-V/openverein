# Aufgaben

## 1. Ansichten-API

- [x] 1.1 Filteraufbereitung für Anlegen und Aktualisieren gemeinsam verwenden.
- [x] 1.2 Eigentümergebundene PATCH-Route mit Zod-Schema, Bereichsprüfung und transaktionalem Audit-Event ergänzen.
- [x] 1.3 Beim Anlegen die transaktionale Namensprüfung und eine dokumentierte Konfliktantwort mit den IDs betroffener eigener Ansichten ergänzen.

## 2. Gemeinsamer Ansichtenwähler

- [x] 2.1 Die ausdrücklich ausgewählte Ansichts-ID über Filteränderungen hinweg erhalten und „Ansicht aktualisieren“ bei geänderten Filtern mit Bestätigung und Erfolgsmeldung anbieten.
- [x] 2.2 Namenskonflikte im Speicherformular mit den Optionen „Ansicht aktualisieren“ und „Anderen Namen vergeben“ behandeln. Bei mehreren Bestandsansichten die eindeutige Auswahl ermöglichen.

## 3. Gezielte Prüfung

- [x] 3.1 API-Tests für Eigentümerschaft, Verein, Bereich, unveränderte Freigabe, Altbestände und gleichzeitiges Anlegen vorbereiten.
- [x] 3.2 Browsertests für die Aktualisierung, das Abbrechen und den Namenskonflikt im gemeinsamen Picker in Mitgliederliste und Ehrungsübersicht vorbereiten.
- [x] 3.3 Ausschließlich die relevanten Tests nacheinander ausführen. Vitest mit einem Worker und deaktivierter Testdatei-Parallelität, Playwright mit einem Worker. Umfangreiche Testläufe bedürfen ausdrücklicher Zustimmung.

## Prüfnachweis

- Vitest meldete `tests/reports.test.ts` und `tests/views.test.ts` als bestanden.
- Playwright führte `e2e/18-views.spec.ts` und `e2e/25-honours.spec.ts` mit einem Worker aus. Im letzten Lauf bestanden alle elf Tests.
- Die Prüfung war auf diese vier Testdateien begrenzt.

## 4. Direkte Aktualisierung

- [x] 4.1 Neu gespeicherte Ansicht auswählen und die Aktualisierung nur bei geänderten Filtern einer ausgewählten eigenen Ansicht anzeigen.
- [x] 4.2 Den Ablauf mit den Browsertests der Mitgliederliste und Ehrungen prüfen.
- [x] 4.3 „Ansicht aktualisieren“ unter den gespeicherten Ansichten anzeigen und die Sichtbarkeit im geöffneten Menü prüfen.
- [x] 4.4 In der Mitgliederliste nach Auswahl, Neuladen und Bearbeiten eines Filterwerts das eindeutige Aktualisierungsziel prüfen.

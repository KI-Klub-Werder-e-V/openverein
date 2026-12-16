# Aufgaben

## 1. Ansichten-API

- [ ] 1.1 Filteraufbereitung für Anlegen und Aktualisieren gemeinsam verwenden.
- [ ] 1.2 Eigentümergebundene PATCH-Route mit Zod-Schema, Bereichsprüfung und transaktionalem Audit-Event ergänzen.
- [ ] 1.3 Beim Anlegen die transaktionale Namensprüfung und eine dokumentierte Konfliktantwort mit den IDs betroffener eigener Ansichten ergänzen.

## 2. Gemeinsamer Ansichtenwähler

- [ ] 2.1 Die ausdrücklich ausgewählte Ansichts-ID über Filteränderungen hinweg erhalten und „Ansicht aktualisieren“ mit Bestätigung anbieten.
- [ ] 2.2 Namenskonflikte im Speicherformular mit den Optionen „Ansicht aktualisieren“ und „Anderen Namen vergeben“ behandeln. Bei mehreren Bestandsansichten die eindeutige Auswahl ermöglichen.

## 3. Gezielte Prüfung nach Freigabe zur Testausführung

- [ ] 3.1 Die relevanten API-Fälle für Eigentümerschaft, Verein, Bereich, unveränderte Freigabe, Altbestände und gleichzeitiges Anlegen prüfen.
- [ ] 3.2 Die Aktualisierung, das Abbrechen und den Namenskonflikt im gemeinsamen Picker in Mitgliederliste und Ehrungsübersicht prüfen.
- [ ] 3.3 Ausschließlich die relevanten Tests nacheinander ausführen. Vitest mit einem Worker und deaktivierter Testdatei-Parallelität, Playwright mit einem Worker. Umfangreiche Testläufe bedürfen ausdrücklicher Zustimmung.

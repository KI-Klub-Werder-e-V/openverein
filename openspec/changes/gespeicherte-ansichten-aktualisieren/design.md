# Entwurf

## Context

Mitgliederliste und Ehrungsübersicht nutzen `ViewPicker` und `/api/v1/member-views`. Die API unterstützt Abrufen, Anlegen und Löschen. Der Picker erkennt eine passende Ansicht anhand ihrer Filter. Sobald jemand die Filter ändert, kann dieser Vergleich die zuvor ausgewählte Ansicht nicht mehr bestimmen. Auch verschiedene Ansichten können die gleichen Filter enthalten.

## Goals / Non-Goals

Die beiden Bereiche nutzen denselben Bearbeitungsablauf. Die API schreibt beim Aktualisieren ausschließlich die Filterparameter.

## Decisions

- Der gemeinsame Picker merkt sich die ID der ausdrücklich gewählten Ansicht unabhängig von den aktuellen Filterparametern. Eine Filteränderung bewahrt diese Auswahl. Die Wahl einer anderen oder eingebauten Ansicht ersetzt oder beendet sie. Der Filtervergleich kann weiterhin die Anzeige einer passenden Ansicht unterstützen. Nach dem Speichern ist die neue ID ausgewählt. Die direkte Aktualisierung erscheint nur für eine ausgewählte eigene Ansicht, sobald deren Filter von den gespeicherten Werten abweichen.
- „Ansicht aktualisieren“ öffnet eine Bestätigung mit dem Zielnamen. Bei einem Namenskonflikt bleibt das Formular mit seinen Eingaben erhalten. Die Abfrage bietet „Ansicht aktualisieren“ und „Anderen Namen vergeben“. Gibt es mehrere Treffer, zeigt die Auswahl unterscheidbare Angaben wie Freigabe und Erstellungszeitpunkt sowie bei Bedarf eine eindeutige Kennung. Der Dialog nennt vor dem Schreiben das gewählte Ziel. Beide Abläufe verwenden dieselbe Bestätigung und Aktualisierung.
- `PATCH /api/v1/member-views/:id?scope=…` ergänzt die bestehende Ressource. Das Zod-Schema nimmt ausschließlich `params` an. Anlegen und Aktualisieren verwenden dieselbe bereichsspezifische Aufbereitung. Ehrungsansichten speichern dabei ausschließlich die Jubiläumsstufen. Die Route verwendet die bestehende Authentifizierung und prüft Mitgliedsleserecht, Eigentümerschaft, Verein und Ansichtsbereich. Die Berechtigung zum Löschen fremder geteilter Ansichten begründet kein Aktualisierungsrecht. Die API protokolliert die Filteränderung in derselben Transaktion als Audit-Event.
- `POST /api/v1/member-views` bleibt die Anlegeaktion. Bei einem Namenskonflikt antwortet die API mit einem dokumentierten `409`-Problem und den IDs der kollidierenden eigenen Ansichten. Der serverseitige Konflikt ist maßgeblich, auch bei veralteter Ansichtenliste. Der Name wird wie bisher außen getrimmt und anschließend ohne Beachtung der Groß- und Kleinschreibung verglichen. Identische Namen in anderen Ansichtsbereichen, Vereinen oder bei anderen Eigentümer:innen bleiben zulässig.
- Beim Anlegen sperrt die Transaktion zuerst die Zeile des Eigentümerkontos in `app_user` und prüft danach im selben Vorgang auf den Namen innerhalb von Verein und Bereich. Parallel eintreffende Anfragen derselben Person prüfen nacheinander. Alte Duplikate bleiben mit ihrer jeweiligen ID adressierbar. Der Entwurf benötigt keine Datenmigration.

## Risks / Trade-offs

- Gleichnamige Bestandsansichten können ähnliche Angaben haben. Die eindeutige Kennung sichert die gezielte Auswahl auch in diesem Fall.
- Das Sperren des Eigentümerkontos serialisiert Anlegevorgänge derselben Person auch über mehrere Ansichtsbereiche hinweg. Der gesperrte Abschnitt umfasst die Namensprüfung, das Anlegen und den Audit-Eintrag.

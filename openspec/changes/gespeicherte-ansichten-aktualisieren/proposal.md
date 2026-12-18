# Gespeicherte Ansichten aktualisieren

## Why

Wer die Filter einer eigenen gespeicherten Ansicht ändern möchte, muss sie derzeit neu anlegen. Dabei kann ein weiterer Eintrag gleichen Namens entstehen oder eine bestehende Rollenfreigabe verloren gehen.

## What Changes

- Wer eine eigene Ansicht ausgewählt und ihre Filter geändert hat, kann sie nach Bestätigung mit den aktuellen Filtern aktualisieren. Die Oberfläche meldet die erfolgreiche Aktualisierung.
- Bei einem gleichen eigenen Namen im selben Verein und Ansichtsbereich bietet die Oberfläche die Aktualisierung einer bestehenden Ansicht oder die Eingabe eines anderen Namens an. Groß- und Kleinschreibung spielen beim Vergleich keine Rolle.
- Die API verhindert neue Namensduplikate auch bei gleichzeitigen Anfragen. Bereits vorhandene gleichnamige Ansichten bleiben einzeln auswählbar.
- Beim Aktualisieren bleiben Name, Eigentümerschaft und Rollenfreigabe erhalten.

## Capabilities

### Modified Capabilities

- `members` erhält Regeln für das Aktualisieren eigener Ansichten und den Umgang mit Namenskonflikten in allen Ansichtsbereichen.

## Impact

Gemeinsamer Ansichtenwähler in Mitgliederliste und Ehrungsübersicht, öffentliche Ansichten-API und Audit-Protokoll. Der Change baut auf den Ansichtsbereichen aus `jubilaeumsfilter-ehrungen` auf.

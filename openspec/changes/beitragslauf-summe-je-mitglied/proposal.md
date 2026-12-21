## Why
In der Vorschau eines Beitragslaufs steht der Name nur in der ersten Zeile eines Mitglieds. Hat ein Mitglied mehrere Zeiträume, wirkt die zweite Zeile wie ein fremdes Mitglied, und die Summe pro Rechnung fehlt (#243).

## What Changes
Positionen eines Mitglieds stehen ohne Trennlinie zusammen. Bei mehreren Positionen folgt eine Summenzeile mit Name, Anzahl und Betrag der berechneten Positionen. Abgewählte Positionen zählen nicht mit. Jede Folgezeile trägt den Namen unsichtbar für Screenreader.

## Capabilities
- fees

## Impact
Nur die Vorschau-Tabelle in `FeeRuns.tsx` und ihre Styles. Keine API-, Daten- oder Abrechnungsänderung.

## Context

Die Demo-Startseite hat schon eine Kopierzeile (`CopyLine` in `DemoStart.tsx`) mit Symbolwechsel und Statusmeldung. Sie ist auf Befehle in einem `<pre>` zugeschnitten.

## Decisions

- **Eigener kleiner Baustein.** `CopyButton` bekommt Name und Text und liefert nur den Knopf samt Statusmeldung. Er benutzt die vorhandene Klasse `icon-btn` (kleiner gesetzt, damit die Zeile ihre Höhe behält) und nur Tokens.
- **Für alle sichtbar, die den Wert sehen.** Kopieren ändert nichts, es braucht kein Schreibrecht.
- **Wert unverändert.** Die Nummer wird nicht normalisiert; wer sie einfügt, bekommt, was im Datensatz steht.
- **Statusmeldung statt Toast.** Die Meldung steht im Knopf selbst (`role="status"`), bei Erfolg nur für Screenreader, bei Misserfolg sichtbar. So braucht es keine neue Meldungsschicht.
- **Zeitgeber aufräumen.** Beim Schließen der Ansicht wird der Rücksetz-Zeitgeber gelöscht.

## Risks

- `navigator.clipboard` gibt es nur in sicheren Kontexten. Dafür gibt es den Hinweistext. Auf die alte `execCommand`-Lösung wird verzichtet.

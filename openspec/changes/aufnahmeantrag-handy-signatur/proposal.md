## Why
Wer den Antrag am PC ausfüllt, soll mit dem Finger unterschreiben können, ohne persönliche Angaben erneut einzugeben.

## What Changes
- **BREAKING** Unterschriften akzeptieren nur Finger und Stift. Der Wechsel zur Maus entfällt.
- Das SEPA-Feld bietet am PC einen QR-Code und auf Touchgeräten direkt das Zeichenfeld.
- Eine kurzlebige Übergabe liefert dem Formular die bestätigte Unterschrift.

## Capabilities
### Modified Capabilities
- `sepa` ergänzt die digitale Unterschrift im Online-Antrag.

## Impact
Öffentliche Formular-API, React-Antragsformular und Tests. Keine Migration.

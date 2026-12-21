## Why
Die Vorschlagsliste deutet das letzte Wort des Kontoinhabers als Nachnamen. Eine Korrektur erfordert bisher einen API-Aufruf.

## What Changes
Ein Namensfeld im Seitenpanel „Haushalt zusammenfassen“ erlaubt die Anpassung vor der Anlage. Die Detailansicht unterstützt die spätere Umbenennung.

## Capabilities
### Modified Capabilities
- members: Haushaltsnamen vorschlagen und bearbeiten.

## Impact
Die Vorschlags-API liefert suggestedName. Die Oberfläche verwendet die vorhandenen POST- und PATCH-Routen.

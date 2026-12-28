## Warum

Im Protokoll einer Versammlung steht „Anwesend: X von Y Mitgliedern“. Y wurde bei jedem Abruf neu aus den Mitgliedsdaten gezählt. Nach dem Abschluss änderte sich das Protokoll also, wenn ein Mitglied hinzukam oder ein Gruppenzeitraum korrigiert wurde. Ein festgeschriebenes Protokoll darf sich nicht mehr ändern.

Außerdem bucht eine Korrektur des Gruppenzeitraums, die eine Zugehörigkeit wieder öffnet oder ein Ende verschiebt, den Eintrag `member.group_ended` („Gruppe beendet“). Das Änderungsprotokoll zeigt dann das Gegenteil dessen, was geschehen ist.

## Was ändert sich

- Beim Abschließen einer Versammlung wird Y gespeichert (`assembly.eligible_count`, Migration 0149). Abgerufen und gedruckt wird dieser Wert, solange die Versammlung abgeschlossen ist.
- Versammlungen, die vor dieser Migration abgeschlossen wurden, behalten `NULL` und werden weiterhin live gezählt. Sie werden nicht rückwirkend befüllt, weil ein heute ermittelter Wert nicht der damals gültige wäre. Das ist eine offene rechtliche Frage für den Verein.
- `member.group_ended` wird nur gebucht, wenn ein Ende neu gesetzt wird. Jede andere Änderung des Zeitraums bucht `member.group_changed`.

## Entscheidungen

- **Ein Endpunkt für Beginn und Ende.** `PATCH /group-memberships/:id` bekommt optionale Felder `validFrom` und `validTo`. Das bestehende Beenden (nur `validTo`) bleibt damit kompatibel.
- **Audit-Aktion nach Feld.** Ändert sich der Beginn, ist es `member.group_changed`. Sonst bleibt `member.group_ended`, wie bisher.
- **Keine neue Prüfung im Code.** Überlappung schützt der bestehende Exclusion-Constraint auf `group_membership`, die Meldung kommt über `CONSTRAINT_MESSAGES`.
- **Oberfläche im Blatt.** Eigene Zeile mit Stift-Schaltfläche pro Zugehörigkeit, Formular inline, wie „Gruppe hinzufügen“.

## Warum

Eine Gruppenzugehörigkeit lässt sich beenden, aber der Beginn lässt sich nicht ändern, und ein falsch gesetztes Ende lässt sich nicht zurücknehmen. Wer sich vertippt hat, kann das Datum nur direkt in der Datenbank korrigieren (Issue #232).

## Was ändert sich

- `PATCH /api/v1/group-memberships/:id` nimmt `validFrom` und `validTo` entgegen. Fehlt ein Feld, bleibt es unverändert. Mindestens eines muss angegeben sein.
- Die Prüfungen bleiben: Das Ende darf nicht vor dem Beginn liegen, und der Zeitraum darf sich mit keiner anderen Zugehörigkeit derselben Gruppe überlappen (DB-Constraint, Meldung „schon in der Gruppe“).
- Das Ändern des Beginns wird als `member.group_changed` protokolliert, mit altem und neuem Beginn und Ende, in derselben Transaktion. Das Beenden bleibt `member.group_ended`.
- Im Mitgliedsblatt gibt es neben jeder Zugehörigkeit „Zeitraum bearbeiten“. Es öffnet „ab“ und „bis (leer = offen)“.

## Nicht im Umfang

- Die Zugehörigkeit löschen und neu anlegen: bleibt unverändert (`DELETE`, protokolliert).
- Rückwirkende Änderungen an Beiträgen oder Rechnungen, die aus der Zugehörigkeit entstanden sind.

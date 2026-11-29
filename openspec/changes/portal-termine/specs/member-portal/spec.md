## ADDED Requirements

### Requirement: Termine im Mitgliederportal
Das System MUSS (SHALL) einem Mitglied im Portal die Termine der für es sichtbaren Kalender zeigen und bei kostenlosen Terminen mit Rückmeldung eine Zu-/Absage mit Warteliste erlauben; kostenpflichtige Termine werden angezeigt, aber nicht im Portal gebucht. Ein persönlicher ICS-Abo-Link MUSS die sichtbaren Termine ohne Anmeldung liefern und unabhängig vom 30-Tage-Ablauf der Portal-Anmeldung gültig bleiben. Die Funktion unterliegt dem Portal-Schalter „Termine ansehen".

#### Scenario: Sichtbarkeit nach Gruppen
- **WHEN** ein vereinsweiter Kalender und ein nur für den Vorstand sichtbarer Kalender Termine haben und das Mitglied nicht im Vorstand ist
- **THEN** zeigt das Portal nur die vereinsweiten Termine; tritt das Mitglied dem Vorstand bei, erscheinen auch dessen Termine

#### Scenario: Zusage mit Warteliste
- **WHEN** ein kostenloser Termin mit Rückmeldung voll ist und ein Mitglied zusagt
- **THEN** kommt es auf die Warteliste und rückt nach, sobald ein Platz frei wird

#### Scenario: Kostenpflichtiger Termin nicht buchbar
- **WHEN** ein Mitglied einen kostenpflichtigen Termin im Portal buchen will
- **THEN** lehnt das Portal die Rückmeldung mit Hinweis auf den Verein ab

#### Scenario: Abo überlebt den Sitzungsablauf
- **WHEN** ein Mitglied seinen Kalender-Abo-Link abonniert und sich danach 30 Tage nicht im Portal anmeldet
- **THEN** liefert der Link weiterhin die für das Mitglied sichtbaren Termine

#### Scenario: Termine abgeschaltet
- **WHEN** der Verein „Termine ansehen" abschaltet
- **THEN** verbirgt das Portal den Reiter und lehnt Terminabruf und Rückmeldung serverseitig ab

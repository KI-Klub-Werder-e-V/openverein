## MODIFIED Requirements

### Requirement: Zahlungen werden über einen idempotenten Abgleich gebucht
Das System MUSS (SHALL) jede bestätigte Zahlungszuordnung genau einmal buchen und die Buchung jeder rückgängig gemachten Zuordnung genau einmal als Storno buchen, und zwar vor jedem Lesen des Buchungsjournals, jedem Bericht und jeder Änderung der Sperre. Das Storno MUSS (SHALL) am Tag der Rücknahme (höchstens heute, frühestens am ersten offenen Tag nach der Sperre) gebucht werden, aber nie vor dem Datum der Buchung, die es storniert.

#### Scenario: Zahlung storniert
- **WHEN** eine Barzahlung über 60 € storniert wird
- **THEN** zeigt das Buchungsjournal die ursprüngliche Buchung und eine Stornobuchung, und das Original bleibt unverändert

#### Scenario: Zahlung mit Datum in der Zukunft storniert
- **WHEN** eine früher gespeicherte Zahlung mit einem Datum in fünf Tagen heute zurückgenommen wird
- **THEN** trägt die Stornobuchung das Datum der Zahlung, und das Buchungsjournal lässt sich weiter lesen

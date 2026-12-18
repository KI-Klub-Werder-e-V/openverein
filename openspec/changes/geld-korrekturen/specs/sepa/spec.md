## ADDED Requirements

### Requirement: Mandate ohne Mitgliedschaft nur für den ganzen Verein
Das System MUSS (SHALL) Änderungen am Mandat einer zahlenden Person ohne Mitgliedschaft (Aktivieren, Widerrufen, neue Bankverbindung) nur Zugängen mit SEPA-Rechten für den ganzen Verein erlauben; ein auf Gruppen beschränkter Zugang MUSS (SHALL) 403 erhalten, und das Mandat bleibt unverändert.

#### Scenario: Widerruf durch eine gruppenbeschränkte Kassenwart:in
- **WHEN** eine auf die Abteilung Tennis beschränkte Kassenwart:in das Mandat einer Zahler:in ohne Mitgliedschaft widerruft
- **THEN** antwortet das System mit 403 und das Mandat bleibt aktiv

## ADDED Requirements

### Requirement: Kein Zahlungseingang in der Zukunft
Das System MUSS (SHALL) einen von Hand erfassten Zahlungseingang mit einem Datum nach dem heutigen Tag des Vereins mit einer Fehlermeldung ablehnen, die in der Du-Form sagt, dass die Zahlung erst nach dem Eingang zu erfassen ist.

#### Scenario: Zahlung für übermorgen
- **WHEN** eine Kassenwart:in eine Barzahlung mit dem Datum von übermorgen erfasst
- **THEN** antwortet das System mit 400 und `future-payment`, und es entsteht keine Zahlung

### Requirement: Rechnungen ohne Mitglied nur für den ganzen Verein
Das System MUSS (SHALL) Änderungen an einer Rechnung ohne Mitglied (Zahlung, Ausbuchung, Storno, Mahnung, Ausstellen, Entwurf) nur Zugängen mit Rechnungsrechten für den ganzen Verein erlauben; ein auf Gruppen beschränkter Zugang MUSS (SHALL) 403 erhalten, ohne dass etwas gebucht wird.

#### Scenario: Gruppenbeschränkte Kassenwart:in
- **WHEN** eine auf die Abteilung Tennis beschränkte Kassenwart:in eine Zahlung auf eine Rechnung ohne Mitglied erfasst
- **THEN** antwortet das System mit 403 und an der Rechnung entsteht keine Zahlung

### Requirement: Gleiche Steuer auf PDF und E-Rechnung
Das System MUSS (SHALL) im Rechnungs-PDF die enthaltene Umsatzsteuer je Steuersatz wie in der XRechnung ausweisen: aus der Bruttosumme aller Positionen dieses Satzes, auf die Bemessungsgrundlage gerundet, nicht als Summe der je Position gerundeten Steuer.

#### Scenario: Zwei kleine Positionen zu 19 %
- **WHEN** eine Rechnung zwei Positionen zu je 0,10 € brutto mit 19 % ausweist
- **THEN** nennen PDF und XRechnung beide 0,03 € Umsatzsteuer

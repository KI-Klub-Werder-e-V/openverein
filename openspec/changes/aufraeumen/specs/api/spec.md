## ADDED Requirements

### Requirement: Formelschutz in CSV-Ausgaben
Jede CSV-Datei, die das System ausgibt (Listen, Berichte, Exporte, Prüferpaket), MUSS (SHALL) Textzellen, die mit `=`, `+`, `-`, `@`, Tabulator oder Wagenrücklauf beginnen, ein Apostroph `'` voranstellen, damit Tabellenkalkulationen sie als Text und nicht als Formel lesen. Betrags- und Zahlenspalten DÜRFEN NICHT (SHALL NOT) verändert werden, damit negative Beträge Zahlen bleiben.

#### Scenario: Name als Formel
- **WHEN** ein Rechnungsempfänger `=1+1 Formel` heißt und die Kasse das Z3-Paket abruft
- **THEN** steht in `debitoren.csv` `'=1+1 Formel`

#### Scenario: Negativer Betrag
- **WHEN** eine Zeile der EÜR-CSV einen negativen Nettobetrag hat
- **THEN** steht der Betrag ohne Apostroph in der Datei, zum Beispiel `-12,00`

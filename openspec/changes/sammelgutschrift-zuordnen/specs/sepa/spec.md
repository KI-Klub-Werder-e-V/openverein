## ADDED Requirements

### Requirement: Sammelgutschrift einer Einzugsdatei
Das System MUSS (SHALL) eine Gutschrift ohne Einzelreferenzen automatisch einer Lastschrift-Einzugsdatei zuordnen, wenn Buchungsdatum oder Wertstellung zwischen dem Einzugsdatum und zehn Tagen danach liegen und der Betrag genau der Summe aller Positionen der Datei entspricht, auch wenn Positionen schon zurückgegeben sind. Es MUSS (SHALL) die offenen Positionen begleichen.

#### Scenario: Gutschrift mit Wertstellung am Einzugstag
- **WHEN** eine Gutschrift in Höhe der Kontrollsumme vor dem Einzugsdatum gebucht ist und die Wertstellung auf dem Einzugsdatum liegt
- **THEN** werden alle Positionen der Datei beglichen und ihre Rechnungen bezahlt

#### Scenario: Rücklastschrift zuerst
- **WHEN** eine Position der Datei zurückgegeben ist und danach eine Gutschrift in Höhe der Kontrollsumme eingeht
- **THEN** werden die übrigen Positionen beglichen, und die Rechnung der zurückgegebenen Position bleibt offen

#### Scenario: Zurückgegebene Position im Zeitraum
- **WHEN** die Gutschrift vor dem Jahreswechsel gebucht ist und die Rücklastschrift danach
- **THEN** steht die Zahlung der zurückgegebenen Position in der Periode der Gutschrift und ihre Rückbuchung am Tag der Rücklastschrift

### Requirement: Sammelgutschrift nur bei eindeutigem Treffer
Das System DARF NICHT (SHALL NOT) eine Sammelgutschrift automatisch zuordnen, wenn mehr als eine Datei passt oder eine Position der Datei beglichen oder zurückgezogen ist. Zurückgegebene Positionen MÜSSEN (SHALL) unverändert bleiben.

#### Scenario: Betrag passt nicht
- **WHEN** der Betrag nicht der Summe aller Positionen entspricht, auch nicht der der übrigen nach einer Rücklastschrift
- **THEN** wird nichts zugeordnet, und die Gutschrift bleibt im Posteingang

#### Scenario: Zurückgegebene Position schon einzeln gutgeschrieben
- **WHEN** eine Position einzeln gutgeschrieben und zurückgegeben ist und danach eine Gutschrift in Höhe der ganzen Datei eingeht
- **THEN** wird nichts zugeordnet, und die Rücklastschrift steht nur einmal im Journal

#### Scenario: Weder Buchungs- noch Wertstellungsdatum im Fenster
- **WHEN** beide Daten vor dem Einzugsdatum liegen
- **THEN** wird nichts automatisch zugeordnet, und die Gutschrift lässt sich von Hand einer Datei zuordnen

### Requirement: Sammelgutschrift von Hand zuordnen
Das System MUSS (SHALL) eine offene Gutschrift von Hand einer Einzugsdatei desselben Kontos zuordnen lassen, mit denselben Betragsregeln wie die automatische Zuordnung, ohne Zeitfenster und nur für Personen, die Bankdaten und Rechnungen schreiben dürfen. Es MUSS (SHALL) die infrage kommenden Dateien mit der Angabe anbieten, ob der Betrag passt, und die Zuordnung protokollieren.

#### Scenario: Zuordnung von Hand
- **WHEN** eine Kassenwart:in eine offene Gutschrift in Höhe der Kontrollsumme einer eingereichten Datei dieser Datei zuordnet
- **THEN** sind die Rechnungen der Datei bezahlt, der Einzug ist abgeschlossen, und die Zuordnung steht im Protokoll

#### Scenario: Falsche Gutschrift gelöst
- **WHEN** eine Gutschrift von der Datei gelöst und eine andere in Höhe der ganzen Datei zugeordnet wird
- **THEN** begleicht die andere Gutschrift die offenen Positionen

#### Scenario: Betrag passt nicht zur Datei
- **WHEN** die Gutschrift einer Datei zugeordnet werden soll, deren Summe nicht zum Betrag passt
- **THEN** lehnt das System ab und bucht nichts

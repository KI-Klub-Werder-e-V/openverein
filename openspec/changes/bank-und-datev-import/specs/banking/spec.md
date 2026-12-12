## ADDED Requirements

### Requirement: Beträge in Bank-CSV-Dateien
Das System MUSS (SHALL) Beträge in Bank-CSV-Dateien in ganzzahlige Cent umrechnen und dabei den letzten Trenner (Punkt oder Komma) als Dezimalzeichen lesen, außer ihm folgen genau drei Ziffern und nichts mehr: dann MUSS (SHALL) es ihn als Tausendertrenner lesen. Hat die Datei eine Soll/Haben-Spalte („Soll/Haben“, „S/H“, „Soll/Haben-Kennzeichen“), MUSS (SHALL) diese das Vorzeichen bestimmen: S ist ein Ausgang (negativ), H ein Eingang (positiv). Eine Zeile mit einem anderen Wert in dieser Spalte DARF NICHT (SHALL NOT) eingelesen werden; sie MUSS (SHALL) als übersprungen gezählt werden.

#### Scenario: Tausendertrenner ohne Nachkommastellen
- **WHEN** eine CSV-Zeile den Betrag „1.234“ oder „-2.500“ trägt
- **THEN** wird sie als 123400 Cent beziehungsweise −250000 Cent gelesen

#### Scenario: Dezimalzeichen bleiben
- **WHEN** eine CSV-Zeile den Betrag „1.234,56“ oder „1234.56“ trägt
- **THEN** wird sie als 123456 Cent gelesen

#### Scenario: Soll/Haben-Spalte
- **WHEN** eine Zeile den Betrag „120,00“ und in der Soll/Haben-Spalte „S“ trägt
- **THEN** wird sie als Ausgang über −12000 Cent gelesen

#### Scenario: Unbekanntes Kennzeichen
- **WHEN** die Soll/Haben-Spalte einer Zeile weder „S“ noch „H“ enthält
- **THEN** wird die Zeile nicht eingelesen und in der Warnung zu übersprungenen Zeilen mitgezählt

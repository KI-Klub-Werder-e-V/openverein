## ADDED Requirements

### Requirement: BLSV-Meldung zum Jahresanfang
Die Bestandserhebung MUSS (SHALL) neben der bisherigen CSV die Meldestelle BLSV mit XLSX-Download anbieten.

#### Scenario: Mehrere Gruppen
- **WHEN** BLSV für ein Jahr gewählt wird und die Daten vollständig sind
- **THEN** enthält die Datei je natürlichem Mitglied am 1. Januar eine Zeile mit Titel, Name, Vorname, Namenszusatz, Geschlecht (m/w/d), Geburtsdatum (TT.MM.JJJJ) und Spartenkennzeichen
- **AND** die am Stichtag gültigen Gruppen liefern jede hinterlegte Nummer einmal, getrennt durch Kommas

#### Scenario: Pflichtdaten fehlen
- **WHEN** Name, Vorname, Geschlecht, Geburtsdatum oder jede Spartenzuordnung fehlt
- **THEN** nennt die Oberfläche die Mitgliedsnummer und fehlenden Angaben und lädt keine Teildatei herunter

#### Scenario: Anonymisierte Person
- **WHEN** eine am Stichtag gemeldete Person inzwischen anonymisiert ist
- **THEN** fehlt sie in der Datei und sperrt die Meldung nicht

#### Scenario: Eingeschränkte Sicht
- **WHEN** vereinsweites Leserecht oder Zugriff auf erforderliche personenbezogene Felder fehlt
- **THEN** verweigert die API die Meldung

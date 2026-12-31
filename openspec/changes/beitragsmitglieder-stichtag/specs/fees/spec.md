## ADDED Requirements

### Requirement: Beitragsmitglieder am Stichtag
Das System MUSS (SHALL) im Beitrag wie in der Gruppe „Mitglieder am“ mit Datum, Anzahl, Profil-Links und Leerzustand anzeigen. Es MUSS ausschließlich am gewählten Datum gültige Zuordnungen des Beitrags auswerten und jedes sichtbare Mitglied einmal zählen.

#### Scenario: Datum ändern
- **WHEN** eine berechtigte Person einen Beitrag öffnet und einen vergangenen oder zukünftigen Tag auswählt
- **THEN** wechselt die Liste automatisch von heute auf diesen Tag, einschließlich Beginn und Ende sowie offener Zuordnungen ab Beginn

#### Scenario: Zugriffsbereich
- **WHEN** die Übersicht abgefragt wird
- **THEN** sind Leserechte für Beiträge und Mitglieder erforderlich und nur Mitglieder des eigenen Vereins in beiden aktuellen Zugriffsbereichen sichtbar

#### Scenario: Lücke zwischen Zuordnungen
- **WHEN** am gewählten Tag keine sichtbare Zuordnung gilt
- **THEN** erscheinen die Anzahl null und eine Leermeldung

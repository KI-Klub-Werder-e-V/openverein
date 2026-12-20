## ADDED Requirements

### Requirement: Sortierbare Datentabellen
Das System MUSS (SHALL) fachlich frei sortierbare Tabellen über beschriftete Spaltenköpfe mit Tastatur und Maus sortieren. Es MUSS deutschen Text, Zahlen, Centbeträge und Zeitwerte typgerecht vergleichen und fehlende Werte in beiden Richtungen zuletzt anzeigen. Auswahl, Aktionen und fachlich feste Reihenfolgen bleiben ausgenommen.

#### Scenario: Sortierung wechseln
- **WHEN** eine Person eine Spalte erstmals oder nach einer anderen Spalte aktiviert
- **THEN** wechselt die bisherige Reihenfolge zur aufsteigenden Sortierung mit sichtbarem Pfeil und aria-sort am aktiven Kopf

#### Scenario: Richtung wechseln
- **WHEN** die aktive Spalte erneut per Tastatur aktiviert wird
- **THEN** kehrt sich die Richtung um und der Indikator behält seinen Platz

#### Scenario: Gefilterte Seiten
- **WHEN** die Person eine nachladbare Liste sortiert
- **THEN** beginnt die Liste beim ersten Treffer der gesamten sortierten Filtermenge und berücksichtigt nur zugängliche Werte

#### Scenario: Offenen Betrag sortieren
- **WHEN** die Person die Mitgliederliste nach offenem Betrag sortiert
- **THEN** zählt eine vollständig bezahlte Rechnung als 0 €, und Mitglieder ohne zugänglichen Rechnungswert stehen in beiden Richtungen zuletzt

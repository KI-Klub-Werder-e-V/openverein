## ADDED Requirements
### Requirement: Dokumentenauswahl je Beitragslauf
Der Lauf SHALL Vereinsvorgaben übernehmen, Änderungen auf diesen Lauf begrenzen und vor Buchung die Verteilung zeigen.

#### Scenario: Gemischter Lauf
- **WHEN** ein Haushalt per Lastschrift zahlt und ein Mitglied bar
- **THEN** zählt die Vorschau den Haushalt einmal und das Mitglied nach der Barvorgabe

#### Scenario: Mehrere fehlerhafte Beitragsdokumente
- **WHEN** bei der Buchung Mandate, Anschriften oder ideelle Zuordnungen fehlen
- **THEN** nennt der Lauf alle betroffenen Mitglieder und Haushalte und bleibt ungebucht

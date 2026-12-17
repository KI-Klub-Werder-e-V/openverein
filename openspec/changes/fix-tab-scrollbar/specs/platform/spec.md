## ADDED Requirements

### Requirement: Horizontale Reiterleisten ohne vertikalen Überlauf
Die Oberfläche MUSS (SHALL) horizontale Reiterleisten in der Seitennavigation und im Mitgliederdialog in beiden Farbschemata ohne vertikalen Überlauf und mit vollständig sichtbarer aktiver Markierung darstellen.

#### Scenario: Alle Reiter passen
- **WHEN** alle Reiter in die verfügbare Breite passen
- **THEN** bleibt die Leiste ohne Scrollbalken und behält ihre Abstände

#### Scenario: Schmale Ansicht
- **WHEN** die Reiter einer einzeiligen Leiste mehr Platz als die verfügbare Breite benötigen
- **THEN** lässt sich die Leiste horizontal bis zum letzten Reiter scrollen
- **AND** es entsteht kein vertikaler Scrollbereich

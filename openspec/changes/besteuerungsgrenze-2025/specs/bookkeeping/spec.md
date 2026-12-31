## ADDED Requirements

### Requirement: Besteuerungsgrenze je Jahr
Das System MUSS (SHALL) die Bruttoeinnahmen des wirtschaftlichen Geschäftsbetriebs für Wirtschaftsjahre, die bis 2025 beginnen, an 45.000 EUR messen und für Wirtschaftsjahre, die ab 2026 beginnen, an 50.000 EUR.

#### Scenario: 47.000 Euro im Jahr 2025
- **WHEN** der wirtschaftliche Geschäftsbetrieb im Kalenderjahr 2025 47.000 EUR brutto einnimmt
- **THEN** meldet die EÜR, dass die Grenze von 45.000 EUR überschritten ist

#### Scenario: 47.000 Euro im Jahr 2026
- **WHEN** der wirtschaftliche Geschäftsbetrieb im Kalenderjahr 2026 47.000 EUR brutto einnimmt
- **THEN** meldet die EÜR, dass 94 % der Grenze von 50.000 EUR erreicht sind

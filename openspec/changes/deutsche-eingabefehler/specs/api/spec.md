## ADDED Requirements

### Requirement: Deutsche Feldfehler
Das System MUSS (SHALL) jeden Eingabefehler in `errors` mit einem verständlichen deutschen Text beschreiben, auch wenn das Schema des Feldes keinen eigenen Text vorgibt.

#### Scenario: Pflichtfeld leer
- **WHEN** eine Spende ohne Anschrift und mit dem Betrag 0 erfasst wird
- **THEN** meldet die API an den Adressfeldern „Pflichtfeld.“ und nennt beim Betrag die Grenze in Euro

#### Scenario: Eigener Text
- **WHEN** das Schema eines Feldes einen eigenen Text vorgibt
- **THEN** erscheint dieser Text

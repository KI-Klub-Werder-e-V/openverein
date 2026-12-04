## MODIFIED Requirements

### Requirement: Import rollback
The system SHALL tag every created row with its import run, run imports as jobs, and allow rolling back a whole import while no dependent records exist. Import runs SHALL carry their kind; the member import SHALL list and roll back only member runs, and ledger imports SHALL be rolled back by reversal entries (see `bookkeeping`).

#### Scenario: Rollback blocked
- **WHEN** an invoice was issued to a person created by an import
- **THEN** rolling back that import is refused and names the dependent record

#### Scenario: Ledger run not in the member list
- **WHEN** a DATEV booking batch has been imported
- **THEN** it does not appear under "Bisherige Importe" of the member import and the member rollback refuses it

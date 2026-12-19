## ADDED Requirements

### Requirement: Machine-written receipts carry a reproduced signature

The system SHALL print the club's stored signature onto a donation receipt for money, and the prescribed note about the notice beneath it, when and only when `organization.receipt_machine_notified_on` is set and a signature is stored. Without the notice the receipt SHALL stay as it was, however a signature is stored, since a printed signature without that notice makes the receipt formally wrong (R 10b.1 Abs. 4 EStR).

#### Scenario: A signature without the notice

- **WHEN** a signature is stored but no notice date is set
- **THEN** the receipt is written unchanged, with the line left to be signed by hand

#### Scenario: Notice and signature together

- **WHEN** both are set and a receipt for money is written
- **THEN** the receipt carries the signature above the line and the note naming the day the tax office was told

#### Scenario: Gifts in kind stay out

- **WHEN** a receipt covers a gift in kind or a waived claim
- **THEN** no signature is printed, since R 10b.1 Abs. 4 Satz 3 keeps those out of the procedure

### Requirement: The club is told what is still missing

The donation settings SHALL say when a notice date is set while no signature is stored, and SHALL point to the club settings where one is stored.

#### Scenario: Notice without a signature

- **WHEN** a user opens the donation settings with a notice date and no stored signature
- **THEN** the page says the line stays blank until a signature is stored

### Requirement: The notice date is checked and recorded

The system SHALL refuse a notice date that lies in the future, since a date still to come means the tax office has not been told yet, while any stored date makes the procedure print signatures at once. Saving the donation settings SHALL record the notice date in the audit trail, old value and new, because that date decides whether receipts carry a signature.

#### Scenario: A notice date in the future

- **WHEN** the donation settings are saved with a notice date after today
- **THEN** the request is refused with 400 and nothing is stored

#### Scenario: Switching the procedure on leaves a trace

- **WHEN** the notice date is set, changed or cleared
- **THEN** the audit entry for the donation settings carries the old and the new date


## ADDED Requirements

### Requirement: Machine-written receipts carry a reproduced signature

The system SHALL print the club's stored signature onto a donation receipt for money, and the prescribed note about the notice beneath it, when and only when `organization.receipt_machine_notified_on` is set and a signature is stored with the name of its owner (see below). Without the notice the receipt SHALL stay as it was, however a signature is stored, since a printed signature without that notice makes the receipt formally wrong (R 10b.1 Abs. 4 EStR).

#### Scenario: A signature without the notice

- **WHEN** a signature is stored but no notice date is set
- **THEN** the receipt is written unchanged, with the line left to be signed by hand

#### Scenario: Notice and signature together

- **WHEN** both are set and a receipt for money is written
- **THEN** the receipt carries the signature above the line and the note naming the day the tax office was told

#### Scenario: Gifts in kind stay out

- **WHEN** a receipt covers a gift in kind or a waived claim
- **THEN** no signature is printed, since R 10b.1 Abs. 4 Satz 3 keeps those out of the procedure

### Requirement: The printed name belongs to the signature

The system SHALL store the name of the person a signature belongs to together with it, and SHALL print exactly that name beside a reproduced signature, never the typed signer, so that name and signature always match. A new image or its removal SHALL clear the name.

#### Scenario: A signature without a name

- **WHEN** the notice and a signature are set but no name is stored with it
- **THEN** the receipt is written unchanged, since a typed name could belong to somebody else's hand

#### Scenario: A new image takes the name away

- **WHEN** a signature is uploaded, drawn or removed
- **THEN** the stored name is cleared, and it is set again with `PUT /organization/signature/signer`, which needs a stored signature (409 otherwise) and is recorded in the audit trail

### Requirement: The club is told what is still missing

The donation settings SHALL say when a notice date is set while no signature or no name for it is stored, and SHALL point to the club settings where they are stored.

#### Scenario: Notice without a signature

- **WHEN** a user opens the donation settings with a notice date and no stored signature
- **THEN** the page says the line stays blank until a signature and its name are stored

### Requirement: The notice date is part of every save

The system SHALL require `machineNotifiedOn` (a date or null) whenever the donation settings are saved, since leaving it out would switch the procedure off without anyone saying so.

#### Scenario: A save without the field

- **WHEN** the donation settings are saved without `machineNotifiedOn`
- **THEN** the request is refused with 400

### Requirement: The notice date is checked and recorded

The system SHALL refuse a notice date that lies in the future, since a date still to come means the tax office has not been told yet, while any stored date makes the procedure print signatures at once. Saving the donation settings SHALL record the notice date in the audit trail, old value and new, because that date decides whether receipts carry a signature.

#### Scenario: A notice date in the future

- **WHEN** the donation settings are saved with a notice date after today
- **THEN** the request is refused with 400 and nothing is stored

#### Scenario: Switching the procedure on leaves a trace

- **WHEN** the notice date is set, changed or cleared
- **THEN** the audit entry for the donation settings carries the old and the new date


## ADDED Requirements

### Requirement: Confirmation letter for the extended police certificate

The system SHALL write a confirmation letter for a person required to show an extended police certificate, as a PDF on a DIN 5008 sheet with the club's letterhead and the person in the address window. It SHALL carry one wide signature line and a foot naming the club, its register entry and how to reach it, and SHALL require `proofs: write` for that member.

#### Scenario: Letter for one member

- **WHEN** a user with `proofs: write` posts an activity to `POST /members/:id/police-checks/letter.pdf` for a member with a birth date
- **THEN** the answer is a PDF holding the person's name, birth date and address, the activity, and the club's charitable status from its exemption notice

#### Scenario: The two sentences the certificate depends on

- **WHEN** a letter is written from the shipped wording
- **THEN** it holds the request under § 30a Abs. 2 BZRG confirming the conditions of § 30a Abs. 1 Nr. 2 Buchstabe a BZRG, and the purpose that makes the fee go away under Vorbemerkung 1.1.3 of the schedule to § 4 (1) JVKostG

#### Scenario: Without a birth date

- **WHEN** the member has no birth date
- **THEN** the system answers 409 `birth-date-missing` and names the person in the title

#### Scenario: Several members at once

- **WHEN** a user posts member ids to `POST /police-checks/letters.pdf`
- **THEN** the answer is one PDF holding every letter, sorted by postal code and padded to an even page count per letter

#### Scenario: The activity for a batch

- **WHEN** no activity is posted with the batch
- **THEN** every letter names the groups that require a certificate for *that* member; posting one applies the same wording to all of them

#### Scenario: Only where a group requires one

- **WHEN** a person is in no group requiring a certificate
- **THEN** the member detail offers no letter button, so the letter never claims an activity that is not there, and a batch holding that person requires an activity to be given

### Requirement: Wording of the confirmation letter

The system SHALL keep the club's own wording of the letter body in `organization.police_check_letter_template` and SHALL use the shipped default while that is null. Placeholders SHALL be filled when the letter is written, and unknown ones SHALL stay visible. Changing the wording SHALL (MUST) require `settings: write` on top of club-wide `proofs: write`, because the letter leaves the club under its letterhead and with the stored signature; the other settings SHALL stay with `proofs: write` alone.

#### Scenario: Own wording and back again

- **WHEN** a user with club-wide `proofs: write` and `settings: write` saves an own wording and later saves null
- **THEN** the settings report `letterCustom` true and then false, and the wording in force is the shipped default again

#### Scenario: Letters, but not the letterhead

- **WHEN** a user with club-wide `proofs: write` but without `settings: write` sends `letterTemplate` in a `PUT`
- **THEN** the request is refused with 403, while the same user may still change the validity, the activity and whether the signature is printed

#### Scenario: Validity changed on its own

- **WHEN** a `PUT` leaves `letterTemplate` out
- **THEN** the wording stays as it was

### Requirement: Warning about load-bearing sentences

The settings SHALL warn, without blocking, when the wording no longer carries the request under § 30a Abs. 2 BZRG, the reference to Vorbemerkung 1.1.3, or the placeholders for name and activity. The club decides what it writes, since some youth welfare offices prescribe their own wording.

#### Scenario: Load-bearing sentences missing

- **WHEN** the wording holds neither § 30a Abs. 2 BZRG nor Vorbemerkung 1.1.3
- **THEN** the settings show both warnings and still save the wording

### Requirement: The log does not say who was asked

The system SHALL audit writing letters as `police_check.letters_printed` with the number of letters only, never naming a person, as everywhere else in this module. Sending by e-mail is the one exception the user asks for knowingly: it goes through the message queue and therefore records a delivery per recipient, like every other mailing.

#### Scenario: Letters for two members

- **WHEN** letters for two members are written
- **THEN** the audit event holds the count 2 and no name

### Requirement: Sending the letter by e-mail

The system SHALL send confirmation letters to members by e-mail with the letter attached, and SHALL store no copy of the letter: only the activity and whether to print the signature ride along on the message, and the sheet is built when the mail goes out. It SHALL require `proofs: write` and `communication: write` for that member, each in its own scope.

#### Scenario: Sent and left to print

- **WHEN** a user posts member ids to `POST /police-checks/letters/send`
- **THEN** everyone reachable is queued with their own letter attached, and everyone who prefers post, has no address, is suppressed or lies outside the sender's scope for communication is returned with a name and a reason

#### Scenario: Twice in a row

- **WHEN** the same members are posted again while their letters still wait in the queue
- **THEN** they are counted as already queued instead of being sent a second time

### Requirement: The club's stored signature

The system SHALL keep one signature image for the club in `organization.signature_file_id` and SHALL print it above the first signature line of the confirmation letter. It SHALL require `settings: write` to store or remove it and `settings: read` to read it back, and SHALL NOT offer it publicly, unlike the logo. The letter SHALL be writable without it, so a board can still sign by hand.

#### Scenario: Storing and printing

- **WHEN** a user with `settings: write` uploads a PNG or JPG to `POST /organization/signature`
- **THEN** the club reports `hasSignature` true, and a letter written afterwards carries the image on the signature line

#### Scenario: Signing by hand anyway

- **WHEN** a letter is asked for with `signature: false`
- **THEN** the line stays blank, even though a signature is stored

#### Scenario: Not for anyone

- **WHEN** someone without a session asks for `GET /organization/signature`
- **THEN** the system refuses, since a signature anyone could fetch is a signature anyone could paste

### Requirement: Only a format the PDF can carry

The signature SHALL (MUST) be accepted as PNG or JPEG only, unlike the logo, which also takes WebP: it is printed into PDFs, and pdfkit reads no other format. A file it cannot print SHALL be refused when it is uploaded, not when a letter is written.

#### Scenario: A format that cannot be printed

- **WHEN** a WebP is uploaded to `POST /organization/signature`
- **THEN** it is refused with 415, and nothing is stored, so no letter fails later for a signature that was accepted

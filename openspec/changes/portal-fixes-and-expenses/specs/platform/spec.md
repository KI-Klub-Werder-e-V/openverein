## MODIFIED Requirements

### Requirement: Public demo safety
The system SHALL, in demo mode, refuse changes to user accounts, roles, API keys, file uploads and mail-server settings, and SHALL deliver no e-mail outside the server. The one exception is the receipt of a portal expense claim: the upload is checked as usual, but the system SHALL store a generated stand-in PDF instead of the uploaded bytes, so the expense flow can be tried without the demo hosting visitors' files.

#### Scenario: Visitor tries to lock others out
- **WHEN** a visitor on the public demo tries to create a user or an API key
- **THEN** the request is refused with a notice that this is locked in the demo

#### Scenario: Expense receipt in the demo
- **WHEN** a visitor uploads a receipt photo for an expense claim in the demo portal
- **THEN** the upload succeeds, the stored file is the stand-in PDF, and the claim can be submitted

## MODIFIED Requirements

### Requirement: Membership certificate
The system SHALL produce a membership certificate PDF for a member, available to staff for members in their scope and to the member in the portal. In the portal the certificate SHALL open in the browser's PDF viewer, like an invoice.

#### Scenario: Member downloads their own
- **WHEN** a member opens their portal card and downloads the certificate
- **THEN** the PDF states the membership since the join date; another member's certificate is not available to them

#### Scenario: Certificate opens on a phone
- **WHEN** a member taps "Mitgliedsbescheinigung" in the portal
- **THEN** the PDF opens in a new tab instead of a silent download

## MODIFIED Requirements

### Requirement: Expense claims from the portal
The system SHALL let members submit expense claims with a receipt file in the portal, and let the treasurer accept a claim into an open receipt (with that file) or reject it with a reason the member sees. The form SHALL ask for the receipt first (camera or file), SHALL offer the account of the member's current SEPA mandate as payout account (masked) next to entering another account, SHALL name the amount on the submit button, SHALL confirm a submitted claim, and SHALL list the member's earlier claims with status and, for a rejected claim, the reason and a way to submit it again.

#### Scenario: Accepted claim
- **WHEN** the treasurer accepts a claim of 12,80 € and chooses an expense account
- **THEN** an open receipt of 12,80 € with the member's receipt file exists, and the member sees the claim as accepted

#### Scenario: Refund to the mandate account
- **WHEN** a member with an active mandate submits a claim and chooses "Mein Konto"
- **THEN** the claim carries the mandate's account holder and IBAN, and the member never typed or saw the full IBAN

#### Scenario: No mandate
- **WHEN** a member without a mandate asks for a refund to the mandate account
- **THEN** the request is refused and the member is asked to enter an IBAN

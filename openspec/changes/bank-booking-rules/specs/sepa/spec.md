## MODIFIED Requirements

### Requirement: Payment matching and reconciliation inbox
The system SHALL match transactions by rules in fixed order (end-to-end ID of a collection item; invoice number in remittance text; mandate reference; member number; amount plus counterparty IBAN against open items; learned counterparty rules, which are payer rules stored from an assignment and booking rules from `spec:banking`), show each suggestion with score 0–100, the rule and the matched text highlighted, auto-confirm only rules 1–2 above a configurable threshold (default 95), and keep everything else in an inbox with counters (unmatched, suggested, needs receipt) and a keyboard flow; allocations SHALL be many-to-many with the remainder becoming credit or staying open; non-invoice bookings SHALL be allocated directly to account, sphere and cost centre; confirming an allocation SHALL post the journal entry and undoing it SHALL post a reversal.

#### Scenario: Auto-confirm by end-to-end ID
- **WHEN** a credit carries the end-to-end ID of a collection item and scores 98
- **THEN** the allocation is confirmed and posted automatically

#### Scenario: Amount match waits
- **WHEN** a transfer matches an open item only by amount and IBAN
- **THEN** it waits in the inbox as a suggestion

#### Scenario: Collective transfer
- **WHEN** one transfer of 9000 cents pays three invoices of 3000 cents
- **THEN** it is allocated to all three and each is `paid`

#### Scenario: Learned payer rule
- **WHEN** a payment from an IBAN for which a payer rule exists arrives
- **THEN** that payer's and their household's open invoices are suggested, never allocated automatically

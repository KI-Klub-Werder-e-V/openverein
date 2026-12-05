## MODIFIED Requirements

### Requirement: Notice and exit dates
The system SHALL require an exit date whenever a notice date is set, propose the exit date from the organisation's notice rule (for example end of quarter with 6 weeks' notice) and offer a goodwill date (the end of the current exit period without the notice period) as a second choice, warn when the entered exit date breaks the rule, reject an exit date before the join date, and take the exit reason from a configurable list or free text. Before saving, the system SHALL show what changes on the exit date: each group membership and fee assignment that would run past it (each optional, ended by default), and as fixed lines portal access, open invoices, an active mandate and members this person pays for in a household. Saving SHALL end the chosen group memberships and fee assignments at the exit date in the same transaction and remember their previous end dates; withdrawing the termination SHALL restore exactly those end dates.

#### Scenario: Proposed exit date
- **WHEN** notice is received on 10 May under the rule "end of quarter, 6 weeks' notice"
- **THEN** the proposed exit date is 30 June

#### Scenario: Goodwill date
- **WHEN** notice is received on 4 December under the rule "end of year, 3 months' notice"
- **THEN** the proposed exit date is 31 December of the next year and the goodwill date is 31 December of this year

#### Scenario: Exit before join
- **WHEN** an exit date earlier than the join date is entered
- **THEN** the system rejects it

#### Scenario: Keep a group
- **WHEN** a termination is saved with the fee assignment ticked and the group membership "Vorstand" unticked
- **THEN** the fee assignment ends on the exit date and the Vorstand membership keeps running

#### Scenario: Revoke restores what was ended
- **WHEN** a termination ended a group membership that had an end date of its own later than the exit date, and the termination is withdrawn
- **THEN** that membership has its earlier end date again and the fee assignment runs on without end

### Requirement: Member lists with faceted search and saved views
The system SHALL offer global search over name, member number, e-mail and city with typo tolerance, facets (status, group on a date, age range, join and exit date ranges, payment method, mandate state, household, open balance above 0, custom fields) that combine with AND across facets and OR within one facet, shown as removable chips that open their editor in place, a keyboard-operable column picker with per-user columns, and saved views that are private or shared with a role, offered in one picker together with the built-in status views and naming the role they are shared with; a shared view SHALL omit columns the viewer may not see; fee, payment and open-amount columns SHALL appear only for users with the matching fee, SEPA or invoice read right; IBANs SHALL NOT be searchable by fragment, only by exact full IBAN for users with the IBAN right; the first page of 2,000 members with 10 columns SHALL render in under 500 ms server time.

#### Scenario: Shared view respects permissions
- **WHEN** a trainer opens a shared view that contains an IBAN column
- **THEN** the column is omitted for the trainer

#### Scenario: IBAN fragment search
- **WHEN** a user searches for `DE89 3704`
- **THEN** no member is found through the IBAN

#### Scenario: Open amounts only with invoice rights
- **WHEN** a user without invoice read rights loads the member list
- **THEN** the items carry no open amount and the list no open total

#### Scenario: Finance columns follow each module's scope
- **WHEN** a user reads all members but fees, SEPA and invoices only for the group "Fußball" (or has finance write rights without a second factor)
- **THEN** fee plan, payment method, mandate and open amount appear only on members of "Fußball" (none without the second factor), the open total sums only those, and a money facet (mandate, open balance, payment method) narrows the list to them

### Requirement: Bulk actions over all filter results
The system SHALL let a user select all members matching the current filter, confirm a bulk action after seeing what changes per member (before and after, each member deselectable), and run actions over more than 100 members as a background job with a per-record result. A dry run SHALL go through the same checks as the real run without writing. Bulk actions SHALL include adding to and ending a group membership and changing the payment method; a payment-method change needs fee write rights, writes one audit event per member and can be undone by the same action with the previous values.

#### Scenario: Large selection
- **WHEN** an admin adds 101 filtered members to a group
- **THEN** the API answers 202 with a job, and the finished job reports 101 succeeded and none skipped

#### Scenario: Mass edit preview
- **WHEN** an admin asks for a dry run changing three direct-debit members to transfer
- **THEN** the answer lists the three with "Lastschrift" before and "Überweisung" after, and nothing is stored

#### Scenario: Payment method without fee rights
- **WHEN** a user with member but without fee write rights changes the payment method in bulk
- **THEN** the request is refused

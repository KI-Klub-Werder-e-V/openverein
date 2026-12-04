## ADDED Requirements

### Requirement: Grouped navigation with waiting counts
The admin rail SHALL show Übersicht and Aufgaben, then the labelled groups "Verein" (Mitglieder, Anträge, Gruppen, Termine, Versammlungen, Kommunikation, Dokumente) and "Finanzen" (Beiträge, Rechnungen, Bank, Buchhaltung, Spenden), with Einstellungen in the rail foot. Entries with waiting work SHALL show the count as a plain number at their right edge. The counts SHALL come from one endpoint, `GET /api/v1/overview/counts`, which returns a count only for modules the user may read for the whole club (and, for finance, only once the second factor is set up when it is required).

#### Scenario: Counts follow permissions
- **WHEN** a user without finance access loads the counts
- **THEN** the invoice, bank and fee-run counts are null and the rail shows no number next to Rechnungen, Bank or Beiträge

#### Scenario: Count in the rail
- **WHEN** two bank movements are unmatched
- **THEN** the Bank entry shows "2" and its accessible name reads "Bank 2 offen"

### Requirement: Bottom tab bar on phones
Below 860px the admin app SHALL show a bottom tab bar with Übersicht, Mitglieder, Finanzen and Mehr instead of a drawer. Finanzen and Mehr SHALL open a sheet listing their entries with their counts; every route of the rail SHALL be reachable from the bar or its sheets.

#### Scenario: Reach the bank on a phone
- **WHEN** a treasurer on a 390px screen taps Finanzen
- **THEN** a sheet lists Beiträge, Rechnungen, Bank, Buchhaltung and Spenden, and tapping Bank opens the bank page

### Requirement: Overview as a list of waiting work
The overview SHALL lead with "Jetzt dran", one row per kind of waiting work the user may see (overdue invoices with their open total, unmatched bank movements, a fee-run preview with its warnings, new online applications, applicants, the user's open tasks), each with what waits, how much, and a link to the page or filtered view that resolves it. A missing bank account or creditor ID SHALL appear as a row with the reason it blocks money work. When nothing waits, the list SHALL say so.

#### Scenario: Overdue invoices row
- **WHEN** three receivable invoices are past their due date
- **THEN** the overview shows "3 Rechnungen sind überfällig" with their open total and links to the invoice list filtered to overdue

#### Scenario: Missing creditor ID
- **WHEN** a treasurer's club has no creditor ID
- **THEN** the overview shows a row saying direct debits need it, linking to the club settings

## MODIFIED Requirements

### Requirement: Self-ticking first-run checklist
The system SHALL show a first-run checklist whose items tick themselves off from real data: organisation master data and letterhead, SMTP test, chart of accounts, bank accounts and creditor ID, groups and fee plans, members imported or entered, application form published, first fee-run preview, first statement imported, backup target configured. A club-type preset (sport, culture, social, Förderverein) SHALL only preselect groups, fee-plan templates and accounts, without marketing questions. On the overview the checklist SHALL be one row, "Einrichtung: noch X von Y Schritten", naming the next open step and linking to it; the row SHALL disappear when every step is done.

#### Scenario: Item ticks itself
- **WHEN** the first bank statement is imported
- **THEN** the checklist item "first statement imported" shows as done without user action

#### Scenario: Set-up row disappears
- **WHEN** the last open set-up step is done
- **THEN** the overview no longer shows the "Einrichtung" row

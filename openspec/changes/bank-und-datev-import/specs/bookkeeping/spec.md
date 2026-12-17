## MODIFIED Requirements

### Requirement: DATEV Buchungsstapel import
The system SHALL import DATEV EXTF Buchungsstapel files (format 700, category 21) with the opening balances (Saldenvortrag) and the bookings of the current year, dry run first, with errors per line. Each valid row SHALL become one balanced journal entry with source `import` and the import run as source id; DATEV accounts SHALL map by the account's DATEV number, then by its own number, and the Saldenvortrag accounts 9000–9009 to an account "9000 Saldenvorträge" outside the EÜR that is created when missing; BU keys 2, 3, 8 and 9 SHALL split the amount into net and tax on the accounts of the 7 % or 19 % rate valid on the date, with net and tax on the side that is not a money account and the full amount on the money account, whether the money account is Konto or Gegenkonto; KOST1 1–4 SHALL set the sphere and KOST2 the cost centre. Rows dated on or before the lock date, with unknown accounts, unknown cost centres, other BU keys, foreign currency or dates outside the header period SHALL be refused per line and never written. Audit events SHALL be written in the same transaction.

#### Scenario: Opening balances and bookings
- **WHEN** a file carries Bank 1800 € and Kasse 200 € against 9000 on 1 January and a fee income of 119 € with BU key 3 on 15 January
- **THEN** the journal has three import entries, the balances show 1800 € and 200 € opening on the money accounts, and the EÜR shows 100 € income and 19 € output tax

#### Scenario: Closed period
- **WHEN** the lock date is 31 December 2025 and the file has a row dated 30 December 2025
- **THEN** that row is refused as closed and the other rows are imported

#### Scenario: Bank als Gegenkonto mit BU-Schlüssel
- **WHEN** eine Zeile 119 € im Haben auf Konto 4300 mit Gegenkonto Bank 1800 und BU-Schlüssel 3 bucht
- **THEN** steht die Bank mit 119 € im Soll, 4300 mit 100 € und das Umsatzsteuerkonto mit 19 € im Haben

import { expect, it } from 'vitest';
import { parseBankCsv } from './csv.ts';

it('reads a Sparkasse-style CSV export', () => {
  const csv = `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung"
"DE89370400440532013000";"03.11.26";"03.11.26";"GUTSCHR. UEBERWEISUNG";"R-2026-00005 Clara";"Clara Hoffmann";"DE02120300000000202051";"BYLADEM1001";"30,00";"EUR"
"DE89370400440532013000";"04.11.26";"04.11.26";"LASTSCHRIFT";"RUECKLASTSCHRIFT R-2026-00002";"Ben Schulz";"DE75512108001245126199";"";"-123,00";"EUR"
"Kontostand";"";"";"";"";"";"";"";"";""`;
  const { transactions, skipped } = parseBankCsv(csv);
  expect(transactions).toHaveLength(2);
  expect(transactions[0]).toMatchObject({ bookingDate: '2026-11-03', amountCents: 3000, counterpartyName: 'Clara Hoffmann', counterpartyIban: 'DE02120300000000202051', remittance: 'R-2026-00005 Clara' });
  expect(transactions[1]).toMatchObject({ amountCents: -12300, returnReason: 'MS03' });
  expect(skipped).toBe(1);
});

it('reads English-formatted amounts', () => {
  const { transactions } = parseBankCsv('Date,Amount,Purpose\n2026-11-03,"1,234.56",x\n2026-11-03,-12.5,y');
  expect(transactions.map((t) => t.amountCents)).toEqual([123456, -1250]);
});

it('reads a separator before exactly three digits as thousands separator', () => {
  const { transactions } = parseBankCsv('Buchungstag;Betrag\n03.11.26;1.234\n03.11.26;-2.500\n03.11.26;1.234,56\n03.11.26;1234.56\n03.11.26;1.234.567');
  expect(transactions.map((t) => t.amountCents)).toEqual([123400, -250000, 123456, 123456, 123456700]);
});

it('takes the sign from an S/H column and skips rows with an unknown value', () => {
  const { transactions, skipped } = parseBankCsv('Buchungstag;Umsatz;Soll/Haben\n03.11.26;120,00;S\n03.11.26;30,00;H\n03.11.26;-5,00;h\n03.11.26;10,00;X');
  expect(transactions.map((t) => t.amountCents)).toEqual([-12000, 3000, 500]);
  expect(skipped).toBe(1);
});

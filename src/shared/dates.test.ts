import { describe, expect, it } from 'vitest';
import { fiscalYearEnd, periodEnd, proposeExitDate, todayIn } from './dates.ts';

describe('proposeExitDate', () => {
  it('end of quarter with 6 weeks notice (spec scenario)', () => {
    expect(proposeExitDate('2026-05-10', 6, 'quarter_end')).toBe('2026-06-30');
  });
  it('rolls into the next quarter when the notice is too late', () => {
    expect(proposeExitDate('2026-05-25', 6, 'quarter_end')).toBe('2026-09-30');
  });
  it('handles year end and leap years', () => {
    expect(proposeExitDate('2027-11-30', 6, 'year_end')).toBe('2028-12-31');
    expect(periodEnd('2028-02-10', 1)).toBe('2028-02-29');
    expect(proposeExitDate('2026-01-01', 0, 'any_day')).toBe('2026-01-01');
  });
});

describe('fiscal year end', () => {
  it('is the last day of the fiscal year that contains the date', () => {
    expect(fiscalYearEnd('2027-02-10', 4)).toBe('2027-03-31');
    expect(fiscalYearEnd('2027-04-01', 4)).toBe('2028-03-31');
    expect(fiscalYearEnd('2027-03-31', 4)).toBe('2027-03-31');
    expect(fiscalYearEnd('2027-12-31', 4)).toBe('2028-03-31');
    expect(fiscalYearEnd('2027-07-15', 7)).toBe('2028-06-30');
    expect(fiscalYearEnd('2028-02-10', 3)).toBe('2028-02-29');
  });
  it('is 31 December for a calendar fiscal year', () => {
    expect(fiscalYearEnd('2027-05-05', 1)).toBe('2027-12-31');
    expect(proposeExitDate('2027-11-30', 6, 'fiscal_year_end')).toBe('2028-12-31');
  });
  it('rounds the notice date plus notice period up to the fiscal year end', () => {
    expect(proposeExitDate('2026-12-04', 6, 'fiscal_year_end', 4)).toBe('2027-03-31');
    expect(proposeExitDate('2027-02-20', 6, 'fiscal_year_end', 4)).toBe('2028-03-31');
  });
});

describe('todayIn', () => {
  it('uses the business time zone, not UTC', () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Berlin.
    expect(todayIn('Europe/Berlin', new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  });
});

import { describe, expect, it } from 'vitest';
import { anniversaryStart, isHonouredAnniversary, isRoundBirthday, sameDay } from './honours.ts';

describe('honours', () => {
  it('knows the honoured anniversaries and round birthdays', () => {
    expect([5, 10, 12, 15, 25, 40].filter(isHonouredAnniversary)).toEqual([10, 15, 25, 40]);
    expect([17, 18, 20, 30, 65, 66, 100, 101].filter(isRoundBirthday)).toEqual([18, 30, 65, 100, 101]);
  });
  it('moves 29 February to the 28th outside leap years', () => {
    expect(sameDay('2000-02-29', 2026)).toBe('2026-02-28');
    expect(sameDay('2000-02-29', 2028)).toBe('2028-02-29');
    expect(sameDay('1990-07-04', 2026)).toBe('2026-07-04');
  });
});

describe('anniversaryStart', () => {
  it.each([
    ['1998-03-01', null, null, '1998-03-01'],
    ['1998-03-01', '1988-06-15', 0, '1998-03-01'],
    ['1998-03-01', '1988-06-15', 14, '2002-06-15'],
    ['1998-06-15', '1984-06-15', 14, '1998-06-15'],
    ['1998-03-01', '1978-06-15', 14, '1998-03-01'],
    ['1998-06-16', '1984-06-15', 14, '1998-06-16'],
    ['1998-06-14', '1984-06-15', 14, '1998-06-15'],
    ['2001-01-01', '2000-02-29', 16, '2016-02-29'],
    ['2001-01-01', '2000-02-29', 18, '2018-02-28'],
  ] as const)('join %s, birth %s, minimum %s', (join, birth, age, start) => {
    expect(anniversaryStart(join, birth, age)).toEqual({ start });
  });

  it.each([[null, '2000-01-01'], ['2001-02-29', '2000-01-01'], ['2001-01-01', '1999-02-29'],
    ['2001-01-01', null], ['2001-01-01', '2001-01-02']])('flags inconsistent dates %s / %s', (join, birth) => {
    expect(anniversaryStart(join, birth, 14)).toHaveProperty('error');
  });
});

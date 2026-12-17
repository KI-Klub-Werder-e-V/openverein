import { z } from 'zod';

/** Membership anniversaries honoured: from 10 years, every 5 years. */
export const isHonouredAnniversary = (years: number) => years >= 10 && years % 5 === 0;
export const ANNIVERSARY_YEARS = Array.from({ length: 19 }, (_, i) => 10 + i * 5);
export const ANNIVERSARY_FILTER = 'jubilaeen';

export const anniversaryYearsFilter = z.string()
  .max(57)
  .regex(/^\d{2,3}(,\d{2,3})*$/)
  .transform((value) => value.split(',').map(Number))
  .pipe(z.array(z.number().int().min(10).max(100).multipleOf(5)).max(ANNIVERSARY_YEARS.length))
  .transform((years) => [...new Set(years)].sort((a, b) => a - b));

export function parseAnniversarySelection(params: URLSearchParams) {
  const values = params.getAll(ANNIVERSARY_FILTER);
  return anniversaryYearsFilter.optional().safeParse(values.length > 1 ? values : values[0]);
}

const ROUND = new Set([18, 30, 40, 50, 60, 65, 70, 75, 80, 85, 90, 95]);
/** Round birthdays: 18, every 10 from 30, the 5s from 65, and every year from 100. */
export const isRoundBirthday = (age: number) => ROUND.has(age) || age >= 100;

const isLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
/** The same calendar day in `year`; 29 February falls on 28 February in other years. */
export const sameDay = (date: string, year: number) => (date.slice(5) === '02-29' && !isLeap(year) ? `${year}-02-28` : `${year}${date.slice(4)}`);

import { z } from 'zod';

/** Membership anniversaries honoured: from 10 years, every 5 years. */
export const isHonouredAnniversary = (years: number) => years >= 10 && years % 5 === 0;
export const ANNIVERSARY_YEARS = Array.from({ length: 19 }, (_, i) => 10 + i * 5);
export const ANNIVERSARY_FILTER = 'jubilaeen';

export const BIRTHDAY_FILTER = 'geburtstage';
export const BIRTHDAY_AGES = [18, 30, 40, 50, 60, 65, 70, 75, 80, 85, 90, 95, 100];
/** The last selectable birthday milestone covers every age from 100. */
export const birthdayMilestone = (age: number) => Math.min(age, 100);
export const isRoundBirthday = (age: number) => BIRTHDAY_AGES.includes(birthdayMilestone(age));

function milestoneFilter(options: number[]) {
  return z.string()
    .max(options.join(',').length)
    .regex(/^\d{2,3}(,\d{2,3})*$/)
    .transform((value) => value.split(',').map(Number))
    .pipe(z.array(z.number().refine((value) => options.includes(value))).max(options.length))
    .transform((values) => [...new Set(values)].sort((a, b) => a - b));
}

export const anniversaryYearsFilter = milestoneFilter(ANNIVERSARY_YEARS);
export const birthdayAgesFilter = milestoneFilter(BIRTHDAY_AGES);

export function parseHonourSelection(params: URLSearchParams, key: typeof ANNIVERSARY_FILTER | typeof BIRTHDAY_FILTER) {
  const values = params.getAll(key);
  const schema = key === ANNIVERSARY_FILTER ? anniversaryYearsFilter : birthdayAgesFilter;
  return schema.optional().safeParse(values.length > 1 ? values : values[0]);
}

const isLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
/** The same calendar day in `year`; 29 February falls on 28 February in other years. */
export const sameDay = (date: string, year: number) => (date.slice(5) === '02-29' && !isLeap(year) ? `${year}-02-28` : `${year}${date.slice(4)}`);

const calendarDate = z.iso.date();

/** Only for the honours report. Each membership period starts afresh. */
export function anniversaryStart(join: string | null, birth: string | null, minimumAge: number | null) {
  if (!join || !calendarDate.safeParse(join).success) return { error: 'Eintrittsdatum fehlt oder ist ungültig.' };
  if (minimumAge === null) return { start: join };
  if (!birth || !calendarDate.safeParse(birth).success) return { error: 'Geburtsdatum fehlt oder ist ungültig.' };
  if (birth > join) return { error: 'Geburtsdatum liegt nach dem Eintritt.' };
  const threshold = sameDay(birth, Number(birth.slice(0, 4)) + minimumAge);
  return { start: threshold > join ? threshold : join };
}

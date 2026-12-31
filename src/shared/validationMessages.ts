import { z } from 'zod';

type Issue = Parameters<z.core.$ZodErrorMap>[0];

const FORMATS: Record<string, string> = {
  email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  url: 'Bitte gib eine gültige Internetadresse ein, zum Beispiel https://example.org.',
  date: 'Bitte gib ein gültiges Datum ein.',
  datetime: 'Bitte gib ein gültiges Datum mit Uhrzeit ein.',
  time: 'Bitte gib eine gültige Uhrzeit ein.',
};
const TYPES: Record<string, string> = {
  string: 'Hier wird ein Text erwartet.',
  number: 'Bitte gib eine Zahl ein.',
  int: 'Bitte gib eine ganze Zahl ein.',
  boolean: 'Hier wird Ja oder Nein erwartet (true oder false).',
  array: 'Hier wird eine Liste erwartet.',
};

/** Amounts are cents in the API and euros on screen: a limit in cents would mislead. */
function amount(value: number | bigint, path: Issue['path']) {
  const field = path?.at(-1);
  return typeof field === 'string' && /cents$/i.test(field)
    ? `${(Number(value) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
    : value.toLocaleString('de-DE');
}

function size(issue: Issue & { code: 'too_small' | 'too_big' }) {
  const small = issue.code === 'too_small';
  const limit = small ? issue.minimum : issue.maximum;
  const word = issue.exact ? 'Genau' : small ? 'Mindestens' : 'Höchstens';
  if (issue.origin === 'string') return small && limit === 1 ? 'Pflichtfeld.' : `${word} ${limit} Zeichen.`;
  if (issue.origin === 'array' || issue.origin === 'set') return `${word} ${limit} ${Number(limit) === 1 ? 'Eintrag' : 'Einträge'}.`;
  const bound = issue.exact ? 'genau' : issue.inclusive ? (small ? 'mindestens' : 'höchstens') : small ? 'größer als' : 'kleiner als';
  return `Der Wert muss ${bound} ${amount(limit, issue.path)} sein.`;
}

/** German text for every check that brings none of its own; zod's defaults are English and technical. */
export function validationMessage(issue: Issue): string {
  // An optional field may also arrive empty: naming the format is right either way.
  if (issue.code === 'invalid_format' && FORMATS[issue.format]) return FORMATS[issue.format]!;
  const missing = issue.input === undefined || issue.input === null || issue.input === '';
  if (missing && ['invalid_type', 'invalid_format', 'invalid_value', 'invalid_union'].includes(issue.code)) return 'Pflichtfeld.';
  switch (issue.code) {
    case 'invalid_type': return TYPES[issue.expected] ?? 'Diese Angabe ist ungültig.';
    case 'too_small':
    case 'too_big': return size(issue);
    case 'invalid_format': return issue.format === 'uuid' ? 'Diese Auswahl ist ungültig.' : 'Bitte prüfe die Schreibweise.';
    case 'invalid_value': return `Diese Auswahl ist ungültig. Möglich: ${issue.values.map(String).join(', ')}.`;
    case 'not_multiple_of': return `Der Wert muss ein Vielfaches von ${issue.divisor.toLocaleString('de-DE')} sein.`;
    case 'unrecognized_keys': return `Unbekannte Angaben: ${issue.keys.join(', ')}.`;
    default: return 'Diese Angabe ist ungültig.';
  }
}

// Imported once by the server and once by the web app. A schema's own message still wins.
z.config({ customError: validationMessage });

import { expect, it } from 'vitest';
import { z } from 'zod';
import './validationMessages.ts';

const message = (schema: z.ZodType, value: unknown) => schema.safeParse(value).error?.issues[0]?.message;

it.each<[string, z.ZodType, unknown, string]>([
  ['null statt Text', z.string(), null, 'Pflichtfeld.'],
  ['fehlende Angabe', z.string(), undefined, 'Pflichtfeld.'],
  ['leerer Text', z.string().trim().min(1), ' ', 'Pflichtfeld.'],
  ['leeres Datum', z.iso.date(), '', 'Bitte gib ein gültiges Datum ein.'],
  ['nichts gewählt', z.uuid(), '', 'Pflichtfeld.'],
  ['keine Auswahl', z.enum(['a', 'b']), null, 'Pflichtfeld.'],
  ['falsche Art', z.string(), 5, 'Hier wird ein Text erwartet.'],
  ['keine Zahl', z.number(), 'x', 'Bitte gib eine Zahl ein.'],
  ['keine Zahl in der Adresse', z.coerce.number(), 'x', 'Bitte gib eine Zahl ein.'],
  ['Kommazahl', z.number().int(), 1.5, 'Bitte gib eine ganze Zahl ein.'],
  ['null als Betrag', z.number().positive(), 0, 'Der Wert muss größer als 0 sein.'],
  ['zu klein', z.number().min(2000), 1, 'Der Wert muss mindestens 2.000 sein.'],
  ['zu kurz', z.string().min(5), 'abc', 'Mindestens 5 Zeichen.'],
  ['zu lang', z.string().max(2), 'abc', 'Höchstens 2 Zeichen.'],
  ['genaue Länge', z.string().length(2), 'abc', 'Genau 2 Zeichen.'],
  ['leere Liste', z.array(z.string()).min(1), [], 'Mindestens 1 Eintrag.'],
  ['E-Mail', z.email(), 'x', 'Bitte gib eine gültige E-Mail-Adresse ein.'],
  ['Datum', z.iso.date(), '31.12.', 'Bitte gib ein gültiges Datum ein.'],
  ['Kennung', z.uuid(), 'x', 'Diese Auswahl ist ungültig.'],
  ['Muster', z.string().regex(/^\d+$/), 'x', 'Bitte prüfe die Schreibweise.'],
  ['Auswahl', z.enum(['a', 'b']), 'c', 'Diese Auswahl ist ungültig. Möglich: a, b.'],
  ['Alternativen', z.union([z.string(), z.number()]), true, 'Diese Angabe ist ungültig.'],
  ['unbekanntes Feld', z.strictObject({}), { x: 1 }, 'Unbekannte Angaben: x.'],
  ['Vielfaches', z.number().multipleOf(5), 3, 'Der Wert muss ein Vielfaches von 5 sein.'],
  ['eigene Regel ohne Text', z.string().refine(() => false), 'x', 'Diese Angabe ist ungültig.'],
])('%s', (_, schema, value, expected) => expect(message(schema, value)).toBe(expected));

it('nennt Grenzen für Beträge in Euro', () => {
  const schema = z.object({ amountCents: z.number().positive().max(100_000_000) });
  expect(message(schema, { amountCents: 0 })).toBe('Der Wert muss größer als 0,00 € sein.');
  expect(message(schema, { amountCents: 200_000_000 })).toBe('Der Wert muss höchstens 1.000.000,00 € sein.');
});

it('lässt eigene Texte eines Schemas stehen', () => {
  expect(message(z.string().min(3, 'Bitte einen Grund angeben.'), 'x')).toBe('Bitte einen Grund angeben.');
});

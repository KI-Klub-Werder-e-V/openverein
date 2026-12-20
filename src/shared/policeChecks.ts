import { z } from 'zod';

/** Status of a person's extended police certificate (§ 72a SGB VIII). */
export const CHECK_STATUSES = ['missing', 'overdue', 'entry', 'due', 'valid'] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];
export const CHECK_STATUS_LABEL: Record<CheckStatus, string> = { missing: 'Fehlt', overdue: 'Abgelaufen', entry: 'Eintrag vorhanden', due: 'Bald fällig', valid: 'Gültig' };
/** A check falls due this many months before its due date. */
export const DUE_SOON_MONTHS = 3;

/** Only these fields are stored (§ 72a (5) SGB VIII): no copy and no content of the certificate. */
export const policeCheckInput = z.object({
  inspectedOn: z.iso.date(),
  issuedOn: z.iso.date(),
  inspectedBy: z.string().trim().min(1, 'Pflichtfeld.').max(120),
  relevantEntry: z.boolean(),
  /** Defaults to the issue date plus the club's validity. */
  validUntil: z.iso.date().nullish(),
  note: z.string().trim().max(500).nullish(),
});

export const policeCheck = z.object({
  id: z.uuid(),
  inspectedOn: z.string(),
  issuedOn: z.string(),
  inspectedBy: z.string(),
  relevantEntry: z.boolean(),
  validUntil: z.string(),
  note: z.string().nullable(),
  createdAt: z.string(),
});
export type PoliceCheck = z.infer<typeof policeCheck>;

export const memberPoliceChecks = z.object({
  /** null: not required and nothing recorded. */
  status: z.enum(CHECK_STATUSES).nullable(),
  requiredBy: z.array(z.string()),
  records: z.array(policeCheck),
  validYears: z.number().int(),
  /** Whether the club has a stored signature, so the letter form can offer to print it. */
  clubSignature: z.boolean(),
});
export type MemberPoliceChecks = z.infer<typeof memberPoliceChecks>;

export const policeCheckRow = z.object({
  personId: z.uuid(),
  memberId: z.uuid().nullable(),
  name: z.string(),
  requiredBy: z.array(z.string()),
  status: z.enum(CHECK_STATUSES),
  inspectedOn: z.string().nullable(),
  validUntil: z.string().nullable(),
});
export type PoliceCheckRow = z.infer<typeof policeCheckRow>;

/**
 * Default wording of the confirmation letter, after the official templates of the Länder and umbrella
 * organisations. Two sentences carry the whole document: the request under § 30a Abs. 2 BZRG, without
 * which no extended certificate is issued, and the purpose that makes fee 1130 go away under
 * Vorbemerkung 1.1.3 of the schedule to § 4 (1) JVKostG. The club may rewrite all of it.
 */
export const LETTER_TEMPLATE = `Hiermit bestätigen wir, dass

{{name}}, geboren am {{geburtsdatum}},
{{anschrift}}

für {{verein}} ehrenamtlich tätig ist oder tätig werden soll.

Die Tätigkeit umfasst: {{taetigkeit}}. Sie beinhaltet die Beaufsichtigung, Betreuung, Erziehung oder Ausbildung Minderjähriger im Sinne des § 30a Abs. 1 Nr. 2 Buchstabe a BZRG.

Der Verein nimmt Aufgaben der Kinder- und Jugendhilfe wahr und hat nach § 72a Abs. 4 SGB VIII die persönliche Eignung neben- und ehrenamtlich tätiger Personen anhand eines erweiterten Führungszeugnisses zu prüfen. Wir fordern die oben genannte Person hiermit nach § 30a Abs. 2 BZRG auf, ein erweitertes Führungszeugnis vorzulegen, und bestätigen, dass die Voraussetzungen des § 30a Abs. 1 Nr. 2 Buchstabe a BZRG vorliegen.

Die Tätigkeit wird ehrenamtlich ausgeübt. {{freistellung}}

Das Führungszeugnis wird ausschließlich für diese ehrenamtliche Tätigkeit benötigt. Verwendungszweck: Nachweis der persönlichen Eignung für eine ehrenamtliche Tätigkeit in der Kinder- und Jugendarbeit bei {{verein}}. Wir bitten daher, die Gebühr nach Vorbemerkung 1.1.3 des Kostenverzeichnisses (Anlage zu § 4 Abs. 1 JVKostG) nicht zu erheben.`;

/** What the club may put into the letter; everything else on the sheet comes from the club's address and the date. */
export const LETTER_PLACEHOLDERS = {
  name: 'Name der ehrenamtlich tätigen Person',
  geburtsdatum: 'Geburtsdatum (die Meldebehörde braucht es zum Zuordnen)',
  anschrift: 'Anschrift der Person, einzeilig',
  taetigkeit: 'Die Tätigkeit, für die das Zeugnis gebraucht wird',
  verein: 'Name des Vereins',
  freistellung: 'Satz zur Gemeinnützigkeit mit Finanzamt und Freistellungsbescheid',
} as const;

/**
 * Sentences the certificate depends on. A letter without them still prints — the club decides what it
 * writes — but the office may refuse it or charge the fee, so the setting says so before it is saved.
 */
export function letterWarnings(template: string): string[] {
  const out: string[] = [];
  if (!/30a\s*(Abs\.?|Absatz)\s*2/.test(template)) out.push('Die Aufforderung nach § 30a Abs. 2 BZRG fehlt. Ohne sie stellt die Behörde kein erweitertes Führungszeugnis aus.');
  if (!template.includes('1.1.3')) out.push('Der Hinweis auf Vorbemerkung 1.1.3 des Kostenverzeichnisses fehlt. Ohne ihn kostet das Zeugnis 13 €.');
  for (const key of ['name', 'taetigkeit'] as const) if (!new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`).test(template)) out.push(`Der Platzhalter {{${key}}} fehlt; die Angabe steht dann nicht auf dem Schreiben.`);
  return out;
}

export const policeCheckSettings = z.object({
  validYears: z.number().int().min(1).max(10),
  /** The wording in force: the club's own text, otherwise `LETTER_TEMPLATE`. */
  letterTemplate: z.string(),
  /** Whether that wording is the club's own; only then is there something to reset (as with mail templates). */
  letterCustom: z.boolean(),
  /** Empty: every letter names what that member's groups ask for. Filled: the same wording for everyone. */
  letterActivity: z.string(),
  /** Whether the stored signature goes on the letters by default. */
  letterSignature: z.boolean(),
  /** Whether the club has a signature at all; without one there is nothing to put on. */
  signatureStored: z.boolean(),
});

export const policeCheckSettingsInput = z.object({
  validYears: z.number().int().min(1).max(10),
  /** Left out: unchanged. null: back to the default wording. */
  letterTemplate: z.string().trim().min(1).max(4000).nullish(),
  /** Left out: unchanged, as with the wording. */
  letterActivity: z.string().trim().max(300).optional(),
  letterSignature: z.boolean().optional(),
});

/**
 * Suggestion for the activity, so the board rarely has to type it: the groups that ask for a certificate.
 * Empty when no group asks: then nothing may be invented, the wording has to come from the person writing.
 */
export const activityOf = (requiredBy: string[]) =>
  requiredBy.length ? `Mitarbeit in der Gruppe ${requiredBy.join(', ')}` : '';

/** The people for whom a letter would name an activity nobody gave: no group asks for them and no wording is set. */
export const missingActivity = (people: { name: string; requiredBy: string[] }[], taetigkeit: string) =>
  taetigkeit.trim() ? [] : people.filter((p) => p.requiredBy.length === 0).map((p) => p.name);

/** The letter is written from the person, the club and this: nothing about it is stored. */
export const letterInput = z.object({
  taetigkeit: z.string().trim().min(1, 'Pflichtfeld.').max(300),
  /** false: leave the line blank to sign by hand, even though a signature is stored. */
  signature: z.boolean().default(true),
});

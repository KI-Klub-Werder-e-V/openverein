import { customText } from './customFields.ts';

/** Placeholders a mail may use. Values come from the recipient; nothing else is reachable (no code, no paths). */
export const PLACEHOLDERS = {
  vorname: 'Vorname',
  nachname: 'Nachname',
  name: 'Vollständiger Name',
  mitgliedsnummer: 'Mitgliedsnummer',
  verein: 'Name des Vereins',
  rechnungsnummer: 'Rechnungsnummer (nur bei Rechnungsversand)',
  beitragsreferenz: 'Referenz der Beitragsforderung',
  beitragszeitraum: 'Abgerechnete Beitragszeiträume',
  betrag: 'Betrag (bei Beiträgen, Rechnungen und Auslagen)',
  offen: 'Offener Betrag (nur bei Rechnungsversand)',
  faellig: 'Fälligkeitsdatum (bei Beiträgen und Rechnungen)',
  mahnstufe: 'Bezeichnung der letzten Mahnstufe (nur bei Mahnungen)',
  link: 'Link (nur bei Einladungen, Anmeldecodes und Passwort zurücksetzen)',
  portal: 'Link zur Anmeldung im Mitgliederportal',
  code: 'Anmeldecode (nur beim Anmeldecode)',
  entscheidung: 'Entscheidung mit Begründung (bei Änderungswünschen, Anträgen und Auslagen)',
  austritt: 'Austrittsdatum (nur bei Kündigungen)',
  bestaetigung: 'Nummer der Zuwendungsbestätigung (nur beim Versand von Bestätigungen)',
  jahre: 'Lebensjahre oder Jahre im Verein (nur bei Glückwünschen)',
  mandatsreferenz: 'Mandatsreferenz (beim Mitteilen des SEPA-Mandats und bei der Vorabankündigung)',
  glaeubiger_id: 'Gläubiger-ID des Vereins (beim Mitteilen des SEPA-Mandats und bei der Vorabankündigung)',
  einzugsdatum: 'Angekündigtes Einzugsdatum',
  kontoinhaber: 'Kontoinhaber:in des Mandats (nur beim Mitteilen des SEPA-Mandats)',
  iban: 'IBAN des Mandats, bis auf die letzten vier Ziffern verdeckt (nur beim Mitteilen des SEPA-Mandats)',
  unterschrieben: 'Unterschriftsdatum des Mandats (nur beim Mitteilen des SEPA-Mandats)',
} as const;
/**
 * Conditions a mail text may ask about the person who gets the mail. `portal` is true when the address can sign in to the
 * member portal; every other one also needs that function to be allowed for the person (club switch and group rules).
 */
export const CONDITIONS = {
  portal: 'Die Person kann sich im Mitgliederportal anmelden',
  portal_daten: 'Im Portal: Eigene Daten ändern',
  portal_profil: 'Im Portal: Profil pflegen',
  portal_bank: 'Im Portal: Bankverbindung ändern',
  portal_rechnungen: 'Im Portal: Rechnungen ansehen',
  portal_mandat: 'Im Portal: Lastschriftmandat anzeigen',
  portal_dokumente: 'Im Portal: Dokumente ansehen',
  portal_auslagen: 'Im Portal: Auslagen einreichen',
  portal_termine: 'Im Portal: Termine ansehen',
  portal_agenten: 'Im Portal: Agenten-Tokens',
  portal_kuendigen: 'Im Portal: Kündigen',
  portal_kontakt: 'Im Portal: Kontakt zum Verein anzeigen',
  portal_verzeichnis: 'Im Portal: Mitgliederverzeichnis',
} as const;
export type ConditionKey = keyof typeof CONDITIONS;
export type Conditions = Partial<Record<ConditionKey, boolean>>;

// {{#wenn portal_bank}} … {{#sonst}} … {{/wenn}}: the "else" part is optional, blocks do not nest.
const MARK = String.raw`\{\{\s*(?:#wenn\s+[a-z_]+|#sonst|\/wenn)\s*\}\}`;
const MARK_PARTS = new RegExp(String.raw`\{\{\s*(?:#wenn\s+([a-z_]+)|(#sonst)|(\/wenn))\s*\}\}`, 'g');
type Mark = { kind: 'if' | 'else' | 'end'; key: string; start: number; end: number };
const marksOf = (text: string): Mark[] => [...text.matchAll(MARK_PARTS)].map((m) => ({ kind: m[1] !== undefined ? 'if' : m[2] ? 'else' : 'end', key: m[1] ?? '', start: m.index, end: m.index + m[0].length }));

/** True if the text uses conditions at all. */
export const hasConditions = (text: string) => new RegExp(MARK).test(text);

// A marker alone on its line (text) or in its own paragraph (formatted) leaves no empty line behind.
const alone = (text: string, html: boolean) => html
  // Own paragraph, or own line inside a paragraph (the editor sets lines apart with <br>).
  ? text
    .replace(new RegExp(String.raw`<p>\s*(${MARK})\s*</p>\s*`, 'g'), '$1')
    .replace(new RegExp(String.raw`(?<=^|<br\s*/?>|<p>)\s*(${MARK})\s*<br\s*/?>`, 'g'), '$1')
    .replace(new RegExp(String.raw`<br\s*/?>\s*(${MARK})\s*(?=</p>)`, 'g'), '$1')
  : text.replace(new RegExp(String.raw`^[ \t]*(${MARK})[ \t]*(?:\r?\n|$)`, 'gm'), '$1');

/** Open and close tags of a piece of formatted text must pair up, or a condition would cut the markup apart. */
function balanced(html: string) {
  const open: string[] = [];
  for (const m of html.matchAll(/<(\/?)(p|strong|em|u|h2|h3|ul|ol|li|a)\b[^>]*>/gi)) {
    const tag = m[2]!.toLowerCase();
    if (!m[1]) open.push(tag);
    else if (open.pop() !== tag) return false;
  }
  return open.length === 0;
}

/** Why the conditions in a text cannot be used, or null if they are fine (or absent). `html` for the formatted version. */
export function checkConditions(text: string, html = false): string | null {
  // A marker with a typo would otherwise go out as visible text.
  const typo = [...text.matchAll(/\{\{\s*(?:#|\/)[^{}]*\}\}/g)].find((m) => !new RegExp(`^${MARK}$`).test(m[0]));
  if (typo) return `„${typo[0]}“ ist keine gültige Marke. Möglich: „{{#wenn bedingung}}“, „{{#sonst}}“ und „{{/wenn}}“.`;
  const t = alone(text, html);
  const marks = marksOf(t);
  let from: Mark | null = null;
  let branchStart = 0;
  let seenElse = false;
  const piece = (end: number) => (html && !balanced(t.slice(branchStart, end)) ? 'Eine Bedingung darf nur ganze Absätze oder Text innerhalb eines Absatzes umfassen. Setze „{{#wenn …}}“, „{{#sonst}}“ und „{{/wenn}}“ jeweils in einen eigenen Absatz.' : null);
  for (const m of marks) {
    if (m.kind === 'if') {
      if (from) return 'Bedingungen lassen sich nicht verschachteln.';
      if (!(m.key in CONDITIONS)) return `Unbekannte Bedingung „${m.key}“. Möglich: ${Object.keys(CONDITIONS).join(', ')}.`;
      from = m; branchStart = m.end; seenElse = false;
    } else if (m.kind === 'else') {
      if (!from) return '„{{#sonst}}“ steht außerhalb einer Bedingung.';
      if (seenElse) return 'Eine Bedingung hat höchstens einen „{{#sonst}}“.';
      const bad = piece(m.start);
      if (bad) return bad;
      seenElse = true; branchStart = m.end;
    } else {
      if (!from) return '„{{/wenn}}“ ohne „{{#wenn …}}“.';
      const bad = piece(m.start);
      if (bad) return bad;
      from = null;
    }
  }
  return from ? `Zu „{{#wenn ${from.key}}}“ fehlt „{{/wenn}}“.` : null;
}

/**
 * Keeps the part of each block that fits the person: the "if" part when the condition holds, else the "else" part (or
 * nothing). A condition not listed counts as not met. Text that does not pass `checkConditions` is left as it is, so the
 * mistake stays visible, like an unknown placeholder.
 */
export function applyConditions(text: string, conditions: Conditions, html = false): string {
  if (!hasConditions(text) || checkConditions(text, html)) return text;
  const t = alone(text, html);
  const marks = marksOf(t);
  let out = '';
  let pos = 0;
  for (let i = 0; i < marks.length; i++) {
    const open = marks[i]!;
    out += t.slice(pos, open.start);
    // After the check the marks always come as: if, [else], end.
    const second = marks[i + 1]!;
    const elseMark = second.kind === 'else' ? second : null;
    const end = elseMark ? marks[i + 2]! : second;
    const yes = t.slice(open.end, (elseMark ?? end).start);
    const no = elseMark ? t.slice(elseMark.end, end.start) : '';
    out += conditions[open.key as ConditionKey] ? yes : no;
    pos = end.end;
    i += elseMark ? 2 : 1;
  }
  out += t.slice(pos);
  // A line break left at the end of a paragraph (the "else" part was empty) shows nothing, so drop it.
  return html ? out.replace(/<br\s*\/?>\s*<\/p>/g, '</p>') : out.replace(/\n{3,}/g, '\n\n');
}

/** Fixed placeholders plus `custom.<key>` for the club's own (non-sensitive) fields. */
export type PlaceholderValues = Partial<Record<keyof typeof PLACEHOLDERS, string>> & { [custom: `custom.${string}`]: string };

/** Replaces {{vorname}}, {{custom.trikotgroesse}} etc.; unknown placeholders stay visible so the author notices them in the preview. */
export function fill(template: string, values: PlaceholderValues | Record<string, string>) {
  return template.replace(/\{\{\s*([a-z_]+(?:\.[a-z0-9_]+)?)\s*\}\}/g, (all, key: string) => (Object.hasOwn(values, key) ? ((values as Record<string, string | undefined>)[key] ?? '') : all));
}

/** `custom.<key>` values of one person for mail placeholders; sensitive fields are never offered. */
export function customPlaceholders(fields: { id: string; key: string; type: Parameters<typeof customText>[0]; sensitive: boolean }[], custom: Record<string, unknown> | null) {
  const out: Record<`custom.${string}`, string> = {};
  for (const f of fields) if (!f.sensitive) out[`custom.${f.key}`] = customText(f.type, custom?.[f.id]);
  return out;
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Trailing punctuation and an escaped ">" belong to the sentence, not the link.
const link = (url: string) => {
  const m = url.match(/^(.*?)((?:[.,;:!?)]|&gt;)*)$/)!;
  return `<a href="${m[1]}">${m[1]}</a>${m[2]}`;
};

/** Plain text to simple HTML: paragraphs, line breaks, links. */
export function textToHtml(text: string) {
  return text
    .replace(/\r\n/g, '\n')
    // A single blank line separates paragraphs. Keep longer runs as explicit breaks.
    .split(/(?<!\n)\n\n(?!\n)/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>').replace(/https?:\/\/[^\s<]+/g, link)}</p>`)
    .join('\n');
}

export type SystemTemplateKey = 'fee_notice' | 'fee_sepa' | 'invoice' | 'dunning' | 'invitation' | 'login_code' | 'change_decided' | 'resignation_received' | 'application_received' | 'application_accepted' | 'application_rejected' | 'expense_decided' | 'donation_receipt' | 'birthday' | 'anniversary' | 'mandate_request' | 'mandate_notice' | 'password_reset' | 'prenotification' | 'police_check_letter';
export const contributionDunning = { subject: '{{mahnstufe}} zum Beitrag {{rechnungsnummer}}', body: 'Hallo {{vorname}},\n\nfür Deinen Beitrag {{rechnungsnummer}} sind noch {{offen}} offen. Bitte begleiche den Betrag.\n\n{{verein}}' };

export const SYSTEM_TEMPLATES: Record<SystemTemplateKey, { name: string; subject: string; body: string }> = {
  invoice: {
    name: 'Rechnung',
    subject: 'Deine Rechnung {{rechnungsnummer}}',
    body: 'Hallo {{vorname}},\n\nanbei Deine Rechnung {{rechnungsnummer}} über {{betrag}}, fällig am {{faellig}}. Wenn Du uns ein SEPA-Mandat gegeben hast, ziehen wir den Betrag ein; die Rechnung kündigt die Lastschrift an.\n\nViele Grüße\n{{verein}}',
  },
  fee_notice: {
    name: 'Beitragsmitteilung',
    subject: 'Beitragsmitteilung {{beitragsreferenz}}',
    body: 'Hallo {{vorname}},\n\nDein Mitgliedsbeitrag für den Zeitraum {{beitragszeitraum}} beträgt {{betrag}} und ist am {{faellig}} fällig. Die Aufschlüsselung und alle Angaben zur Zahlung findest Du in der Beitragsmitteilung im Anhang.\n\nViele Grüße\n{{verein}}',
  },
  fee_sepa: {
    name: 'SEPA-Lastschriftankündigung',
    subject: 'SEPA-Lastschriftankündigung {{beitragsreferenz}} für den {{einzugsdatum}}',
    body: 'Hallo {{vorname}},\n\nwir ziehen Deinen Mitgliedsbeitrag für den Zeitraum {{beitragszeitraum}} in Höhe von {{betrag}} am {{einzugsdatum}} per SEPA-Lastschrift ein. Bitte sorge für ausreichende Deckung.\n\nMandatsreferenz {{mandatsreferenz}}\nGläubiger-ID {{glaeubiger_id}}\n\nDie Aufschlüsselung der Beiträge findest Du im PDF im Anhang.\n\nViele Grüße\n{{verein}}',
  },
  dunning: {
    name: 'Mahnung',
    subject: '{{mahnstufe}} zu Rechnung {{rechnungsnummer}}',
    body: 'Hallo {{vorname}},\n\nzu unserer Rechnung {{rechnungsnummer}} ist noch {{offen}} offen. Bitte überweise den Betrag in den nächsten Tagen. Falls Du schon gezahlt hast, betrachte diese Nachricht als erledigt.\n\nDie Rechnung liegt noch einmal bei.\n\nViele Grüße\n{{verein}}',
  },
  invitation: {
    name: 'Einladung für einen Zugang',
    subject: 'Dein Zugang zu {{verein}}',
    body: 'Hallo {{name}},\n\nfür Dich ist ein Zugang zur Vereinsverwaltung von {{verein}} eingerichtet. Leg hier Dein Passwort fest (der Link gilt 7 Tage):\n\n{{link}}\n\nViele Grüße\n{{verein}}',
  },
  password_reset: {
    name: 'Passwort zurücksetzen',
    subject: 'Neues Passwort für {{verein}}',
    body: 'Hallo {{name}},\n\njemand hat ein neues Passwort für Deinen Zugang zur Vereinsverwaltung von {{verein}} angefordert. Leg es hier fest (der Link gilt 60 Minuten und nur einmal):\n\n{{link}}\n\nWenn Du das nicht warst, ignoriere diese E-Mail; Dein Passwort bleibt dann unverändert.\n\nViele Grüße\n{{verein}}',
  },
  login_code: {
    name: 'Anmeldecode für das Mitgliederportal',
    subject: 'Dein Anmeldecode: {{code}}',
    body: 'Hallo,\n\nDein Code für das Mitgliederportal von {{verein}} lautet:\n\n{{code}}\n\nEr gilt 10 Minuten. Du kannst ihn eingeben oder Dich über diesen Link anmelden:\n{{link}}\n\nWenn Du keinen Code angefordert hast, ignoriere diese E-Mail.\n\n{{verein}}',
  },
  change_decided: {
    name: 'Änderungswunsch entschieden',
    subject: 'Deine Änderung bei {{verein}}',
    body: 'Hallo {{vorname}},\n\n{{entscheidung}}\n\nViele Grüße\n{{verein}}',
  },
  application_received: {
    name: 'Aufnahmeantrag eingegangen',
    subject: 'Dein Aufnahmeantrag bei {{verein}}',
    body: 'Hallo {{vorname}},\n\ndanke für Deinen Antrag! Im Anhang findest Du eine Kopie davon. Der Vorstand meldet sich, sobald er entschieden hat.\n\nViele Grüße\n{{verein}}',
  },
  application_accepted: {
    name: 'Aufnahme bestätigt',
    subject: 'Willkommen bei {{verein}}',
    body: 'Hallo {{vorname}},\n\nwillkommen im Verein! Deine Mitgliedsnummer ist {{mitgliedsnummer}}.{{entscheidung}}\n\nViele Grüße\n{{verein}}',
  },
  police_check_letter: {
    name: 'Bestätigungsschreiben für das Führungszeugnis',
    subject: 'Dein Bestätigungsschreiben für das erweiterte Führungszeugnis',
    body: 'Hallo {{vorname}},\n\nanbei das Schreiben, mit dem Du Dein erweitertes Führungszeugnis beantragen kannst. Leg es bei der Meldebehörde vor oder lade es hoch, wenn Du online beantragst — damit entfällt die Gebühr.\n\nZeig uns das Zeugnis bitte anschließend einmal; wir vermerken nur, dass wir hineingesehen haben, und behalten keine Kopie.\n\nViele Grüße\n{{verein}}',
  },
  donation_receipt: {
    name: 'Zuwendungsbestätigung',
    subject: 'Deine Zuwendungsbestätigung {{bestaetigung}}',
    body: 'Hallo {{vorname}},\n\nvielen Dank für Deine Unterstützung! Anbei Deine Zuwendungsbestätigung {{bestaetigung}} über {{betrag}} für das Finanzamt.\n\nViele Grüße\n{{verein}}',
  },
  birthday: {
    name: 'Glückwunsch zum Geburtstag',
    subject: 'Alles Gute zum Geburtstag, {{vorname}}!',
    body: 'Hallo {{vorname}},\n\nherzlichen Glückwunsch zum {{jahre}}. Geburtstag! Wir wünschen Dir einen schönen Tag und freuen uns, dass Du dabei bist.\n\nViele Grüße\n{{verein}}',
  },
  anniversary: {
    name: 'Glückwunsch zum Vereinsjubiläum',
    subject: '{{jahre}} Jahre im {{verein}}',
    body: 'Hallo {{vorname}},\n\nheute bist Du seit {{jahre}} Jahren Mitglied im {{verein}}. Danke für Deine Treue!\n\nViele Grüße\n{{verein}}',
  },
  expense_decided: {
    name: 'Auslage entschieden',
    subject: 'Deine Auslage bei {{verein}}',
    body: 'Hallo {{vorname}},\n\nDeine Auslage über {{betrag}}: {{entscheidung}}\n\nViele Grüße\n{{verein}}',
  },
  application_rejected: {
    name: 'Aufnahme abgelehnt',
    subject: 'Dein Aufnahmeantrag bei {{verein}}',
    body: 'Hallo {{vorname}},\n\nleider können wir Deinen Antrag nicht annehmen. {{entscheidung}}\n\nViele Grüße\n{{verein}}',
  },
  mandate_request: {
    name: 'SEPA-Mandat anfordern',
    subject: 'Bitte um ein SEPA-Lastschriftmandat',
    body: 'Hallo {{vorname}},\n\nfür den Einzug Deiner Beiträge brauchen wir ein SEPA-Lastschriftmandat. Bitte trage im angehängten Formular Deine Bankverbindung ein, unterschreib es und schick es uns zurück. Die Anschrift steht unten auf dem Formular.\n\nDie Mandatsreferenz teilen wir Dir mit, bevor wir zum ersten Mal abbuchen.\n\nViele Grüße\n{{verein}}',
  },
  mandate_notice: {
    name: 'SEPA-Mandat mitteilen',
    subject: 'Dein SEPA-Lastschriftmandat bei {{verein}}',
    body: 'Hallo {{vorname}},\n\nwir ziehen Deine Beiträge per SEPA-Lastschrift ein. Hier sind die Angaben zu Deinem Mandat; bitte bewahre sie auf:\n\nGläubiger-ID: {{glaeubiger_id}}\nMandatsreferenz: {{mandatsreferenz}}\nKontoinhaber:in: {{kontoinhaber}}\nIBAN: {{iban}}\nUnterschrieben am: {{unterschrieben}}\n\nVor jeder Lastschrift kündigen wir Dir Betrag und Datum an. Stimmt etwas nicht? Dann antworte einfach auf diese E-Mail.\n\n{{#wenn portal_bank}}\nHat sich Deine Bankverbindung geändert? Das kannst Du auch selbst im Mitgliederportal eintragen: {{portal}}\n{{#sonst}}\nHat sich Deine Bankverbindung geändert? Dann antworte einfach auf diese E-Mail.\n{{/wenn}}\n\nViele Grüße\n{{verein}}',
  },
  prenotification: {
    name: 'Vorabankündigung',
    subject: 'Vorabankündigung: SEPA-Lastschrift zu Rechnung {{rechnungsnummer}}',
    body: 'Hallo {{vorname}},\n\nden Betrag von {{betrag}} zur Rechnung {{rechnungsnummer}} ziehen wir frühestens am {{einzugsdatum}} per SEPA-Lastschrift von Deinem Konto ein.\n\nMandatsreferenz: {{mandatsreferenz}}\nGläubiger-ID: {{glaeubiger_id}}\n\nBitte sorge für Deckung. Die Rechnung hängt an. Stimmt etwas nicht? Dann antworte einfach auf diese E-Mail.\n\n{{#wenn portal_bank}}\nHat sich Deine Bankverbindung geändert? Trag die neue bitte vor dem Einzug selbst im Mitgliederportal ein: {{portal}}\n{{/wenn}}\n\nViele Grüße\n{{verein}}',
  },
  resignation_received: {
    name: 'Kündigung bestätigt',
    subject: 'Deine Kündigung bei {{verein}}',
    body: 'Hallo {{vorname}},\n\nwir haben Deine Kündigung erhalten. Nach der Satzung endet Deine Mitgliedschaft am {{austritt}}; der Vorstand bestätigt das noch.\n\nSchade, dass Du gehst. Danke für Deine Zeit im Verein!\n\n{{verein}}',
  },
};

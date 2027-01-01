import { loadPdfLogo } from '../files/pdfLogo.ts';
import { MANDATE_TEXT } from '../../shared/applications.ts';
import { formatDate } from '../../shared/dates.ts';
import { decrypt, ensureOrgKeyLoaded, maskIban } from '../crypto.ts';
import type { Db } from '../db.ts';
import { Problem } from '../http/problem.ts';
import { personLines } from '../invoices/service.ts';
import { facts, fieldLine, INK, letterhead, mm, MUTED } from '../letterhead.ts';
import { orgToday } from '../members/query.ts';

export interface MandateForm {
  memberId: string;
  personId: string;
  membershipNumber: string;
  name: string;
  /** first name, or the name of an organisation */
  firstName: string;
  email: string | null;
  preferredChannel: 'email' | 'letter' | 'none';
  postalCode: string | null;
  /** address block of the letter (the member) */
  recipientLines: string[];
  /** pre-filled account holder: the holder of the current mandate, otherwise the member */
  holder: { name: string; street: string; place: string };
}

export interface MandateFormOrg {
  logo?: Buffer;
  name: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  email: string | null;
  creditorId: string;
  isDemo: boolean;
  today: string;
}

/** The club's data for the form; refused without a creditor ID, since a mandate without it is not valid. */
export async function mandateFormOrg(db: Db, organizationId: string): Promise<MandateFormOrg> {
  const o = await db.selectFrom('organization').select(['name', 'street', 'postal_code', 'city', 'email', 'creditor_id', 'is_demo']).where('id', '=', organizationId).executeTakeFirstOrThrow();
  if (!o.creditor_id) throw new Problem(409, 'creditor-id-missing', 'Für Mandatsformular und Mitteilung fehlt die Gläubiger-ID des Vereins.', 'Trage sie unter Einstellungen → Verein ein.');
  return { logo: await loadPdfLogo(db, organizationId), name: o.name, street: o.street, postalCode: o.postal_code, city: o.city, email: o.email, creditorId: o.creditor_id, isDemo: o.is_demo, today: await orgToday(db, organizationId) };
}

/** Members (already checked for access by the caller) with what the form and the channel split need. */
export async function mandateForms(db: Db, organizationId: string, memberIds: string[]): Promise<MandateForm[]> {
  if (!memberIds.length) return [];
  const rows = await db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id')
    .select(['member.id', 'member.person_id', 'member.membership_number', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.street', 'person.postal_code', 'person.city', 'person.country', 'person.email', 'person.preferred_channel'])
    .where('member.organization_id', '=', organizationId).where('member.id', 'in', memberIds).orderBy('member.membership_number').execute();
  const mandates = await currentMandates(db, organizationId, rows.map((r) => r.person_id));
  return rows.map((r) => {
    const { name, lines } = personLines(r);
    const place = [r.postal_code, r.city].filter(Boolean).join(' ');
    return {
      memberId: r.id,
      personId: r.person_id,
      membershipNumber: r.membership_number,
      name,
      firstName: r.first_name ?? name,
      email: r.email,
      preferredChannel: r.preferred_channel,
      postalCode: r.postal_code,
      recipientLines: lines,
      holder: { name: mandates.find((m) => m.person_id === r.person_id)?.account_holder ?? name, street: r.street ?? '', place },
    };
  });
}

export interface MandateNotice extends MandateForm {
  mandate: { reference: string; accountHolder: string; ibanMasked: string; signedOn: string };
}

/** The current mandate (active or awaiting the signed copy) of each person, newest first. */
async function currentMandates(db: Db, organizationId: string, personIds: string[]) {
  if (!personIds.length) return [];
  return db.selectFrom('sepa_mandate').select(['person_id', 'reference', 'account_holder', 'iban_encrypted', 'signed_on']).where('organization_id', '=', organizationId)
    .where('person_id', 'in', personIds).where('status', 'in', ['active', 'pending_evidence']).orderBy('created_at', 'desc').execute();
}

/** Members with their current mandate, for telling them its data; members without one are left out. */
export async function mandateNotices(db: Db, organizationId: string, memberIds: string[]): Promise<MandateNotice[]> {
  const forms = await mandateForms(db, organizationId, memberIds);
  const mandates = await currentMandates(db, organizationId, forms.map((f) => f.personId));
  const orgKey = await ensureOrgKeyLoaded(db, organizationId);
  return forms.flatMap((f) => {
    const m = mandates.find((x) => x.person_id === f.personId);
    return m ? [{ ...f, mandate: { reference: m.reference, accountHolder: m.account_holder, ibanMasked: maskIban(decrypt(m.iban_encrypted, orgKey)), signedOn: m.signed_on } }] : [];
  });
}

/** The club's letterhead with the member in the address window and the membership number beside the date. */
function letter(org: MandateFormOrg, f: Pick<MandateForm, 'name' | 'recipientLines' | 'membershipNumber'>, title: string) {
  return letterhead(org, f.recipientLines, title, [['Datum', formatDate(org.today)], ['Mitgliedsnummer', f.membershipNumber]], `${title} ${f.name}`);
}

/**
 * Tells the member the data of their mandate: payee, creditor ID, mandate reference, account holder, the IBAN
 * masked except for its last four digits, and the signing date.
 */
export function renderMandateNotice(org: MandateFormOrg, f: MandateNotice): Promise<Buffer> {
  const { doc, done, left, width, address } = letter(org, f, 'Dein SEPA-Lastschriftmandat');
  doc.moveDown(0.6).font('text').fontSize(10).fillColor(INK).text(`Hallo ${f.firstName},`, { width }).moveDown(0.5).text('wir ziehen Deine Beiträge per SEPA-Lastschrift ein. Hier sind die Angaben zu Deinem Mandat; bitte bewahre sie auf. Vor jeder Lastschrift kündigen wir Dir Betrag und Datum an.', { width, lineGap: 1.5 });
  const y = facts(doc, left, width, doc.y + 14, [
    ['Zahlungsempfänger', [org.name, address].filter(Boolean).join(', ')],
    ['Gläubiger-ID', org.creditorId],
    ['Mandatsreferenz', f.mandate.reference],
    ['Kontoinhaber:in', f.mandate.accountHolder],
    ['IBAN', f.mandate.ibanMasked],
    ['Unterschrieben am', formatDate(f.mandate.signedOn)],
    ['Zahlungsart', 'Wiederkehrende Zahlung'],
  ]);
  doc.font('text').fontSize(10).fillColor(INK).text(`Stimmt etwas nicht oder hat sich Deine Bankverbindung geändert? Dann melde Dich bitte bei uns${org.email ? `: ${org.email}` : '.'}`, left, y + 14, { width, lineGap: 1.5 });
  doc.moveDown(1.5).text(`Viele Grüße\n${org.name}`, { width });
  doc.end();
  return done;
}

/**
 * The mandate form on a DIN 5008 letter (window envelope, form B): payee with creditor ID, the member, the mandate
 * text and fields to fill in. No IBAN and no mandate reference: the reference comes with the pre-notification.
 */
export function renderMandateForm(org: MandateFormOrg, f: MandateForm): Promise<Buffer> {
  const { doc, done, left, right, width, address } = letter(org, f, 'SEPA-Lastschriftmandat');
  doc.moveDown(0.3).font('text').fontSize(10).text('Bitte trag Deine Bankverbindung ein, unterschreib das Formular und schick es an uns zurück.', { width });

  facts(doc, left, width, doc.y + 12, [
    ['Zahlungsempfänger', [org.name, address].filter(Boolean).join(', ')],
    ['Gläubiger-ID', org.creditorId],
    ['Mandatsreferenz', 'teilen wir Dir vor der ersten Lastschrift mit'],
    ['Mitglied', `${f.name}, Mitgliedsnummer ${f.membershipNumber}`],
    ['Zahlungsart', 'Wiederkehrende Zahlung'],
  ]);

  doc.font('text').fontSize(9).fillColor(INK).text(MANDATE_TEXT(org.name, null), left, doc.y + 12, { width, lineGap: 1.5 });

  const line = (x: number, yy: number, w: number, caption: string, text = '') => fieldLine(doc, x, yy, w, caption, text);
  let y = doc.y + 30;
  line(left, y, width, 'Kontoinhaber:in (Vorname, Name)', f.holder.name);
  y += 32;
  line(left, y, width * 0.58, 'Straße und Hausnummer', f.holder.street);
  line(left + width * 0.62, y, width * 0.38, 'Postleitzahl und Ort', f.holder.place);
  y += 32;
  line(left, y, width * 0.58, 'Kreditinstitut');
  line(left + width * 0.62, y, width * 0.38, 'BIC (bei deutschen Konten nicht nötig)');

  // IBAN: 22 boxes for a German IBAN, in groups of four.
  y += 22;
  const box = mm(6.2);
  const gap = mm(1.6);
  let x = left;
  for (let i = 0; i < 22; i++) {
    if (i > 0 && i % 4 === 0) x += gap;
    doc.rect(x, y, box, box).lineWidth(0.5).strokeColor(INK).stroke();
    x += box;
  }
  doc.font('text').fontSize(7.5).fillColor(MUTED).text('IBAN', left, y + box + 2, { width });

  y += box + 44;
  line(left, y, width * 0.4, 'Ort, Datum');
  line(left + width * 0.48, y, width * 0.52, 'Unterschrift Kontoinhaber:in');
  doc.font('text').fontSize(8.5).fillColor(MUTED).text('Gehört das Konto einer anderen Person, trag bitte deren Namen und Anschrift ein; sie unterschreibt dann.', left, y + 18, { width });

  // Return address at the foot of the page.
  const foot = doc.page.height - mm(30);
  doc.moveTo(left, foot).lineTo(right, foot).lineWidth(0.5).strokeColor('#b4b9b0').stroke();
  doc.font('bold').fontSize(9).fillColor(INK).text('Bitte unterschrieben zurück an', left, foot + 6, { width });
  doc.font('text').fontSize(9).fillColor(INK).text([org.name, address, org.email].filter(Boolean).join(' · '), left, doc.y + 1, { width });
  doc.end();
  return done;
}

/** A separate SEPA pre-notification for one issued invoice, to its payer (the holder of the mandate's person). */
export interface Prenotification extends Pick<MandateForm, 'name' | 'firstName' | 'recipientLines' | 'membershipNumber'> {
  invoiceNumber: string;
  amountCents: number;
  mandateReference: string;
  /** earliest debit date: the due date, at least the club's lead time after the notice */
  collectFrom: string;
}

/** The pre-notification letter: amount, earliest debit date, mandate reference and creditor ID, as on the invoice. */
export function renderPrenotification(org: MandateFormOrg, f: Prenotification): Promise<Buffer> {
  const { doc, done, left, width, address } = letter(org, f, 'Vorabankündigung SEPA-Lastschrift');
  const amount = (f.amountCents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  doc.moveDown(0.6).font('text').fontSize(10).fillColor(INK).text(`Hallo ${f.firstName},`, { width }).moveDown(0.5).text(`den Betrag von ${amount} zur Rechnung ${f.invoiceNumber} ziehen wir frühestens am ${formatDate(f.collectFrom)} per SEPA-Lastschrift von Deinem Konto ein. Bitte sorge für Deckung.`, { width, lineGap: 1.5 });
  const y = facts(doc, left, width, doc.y + 14, [
    ['Zahlungsempfänger', [org.name, address].filter(Boolean).join(', ')],
    ['Gläubiger-ID', org.creditorId],
    ['Mandatsreferenz', f.mandateReference],
    ['Rechnung', f.invoiceNumber],
    ['Betrag', amount],
    ['Einzug frühestens am', formatDate(f.collectFrom)],
  ]);
  doc.font('text').fontSize(10).fillColor(INK).text(`Stimmt etwas nicht? Dann melde Dich bitte bei uns${org.email ? `: ${org.email}` : '.'}`, left, y + 14, { width, lineGap: 1.5 });
  doc.moveDown(1.5).text(`Viele Grüße\n${org.name}`, { width });
  doc.end();
  return done;
}

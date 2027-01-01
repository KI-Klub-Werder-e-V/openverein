import { loadPdfLogo } from '../files/pdfLogo.ts';
import { sql } from 'kysely';
import { formatDate } from '../../shared/dates.ts';
import { fill } from '../../shared/mail.ts';
import { LETTER_TEMPLATE } from '../../shared/policeChecks.ts';
import type { Db } from '../db.ts';
import { Problem } from '../http/problem.ts';
import { getBlob } from '../files/store.ts';
import { personLines } from '../invoices/service.ts';
import { fieldLine, INK, letterhead, mm, MUTED, type LetterheadOrg } from '../letterhead.ts';
import { orgToday } from './query.ts';

const TITLE = 'Aufforderung zur Vorlage eines erweiterten Führungszeugnisses';
const SUBTITLE = 'Bestätigung der ehrenamtlichen Tätigkeit · zur Vorlage bei der Meldebehörde oder beim Bundesamt für Justiz';

export interface LetterOrg extends LetterheadOrg {
  /** The sentence about the club's charitable status, built from the exemption notice. */
  exemption: string;
  /** The club's own wording, otherwise the default. */
  template: string;
  /** The board's stored signature, printed above the line; null = the line stays blank to sign by hand. */
  signature: Buffer | null;
  /**
   * Foot of the sheet: who wrote this and where to ask back. No law demands it — § 30a Abs. 2 BZRG prescribes
   * no form at all, and the rules for business letters bind companies, not an association. The registry office
   * has to believe the club exists, though, and a register entry and a telephone number are how it checks.
   */
  registerNumber: string | null;
  email: string | null;
  phone: string | null;
  today: string;
}

export interface LetterPerson {
  personId: string;
  memberId: string;
  name: string;
  birthDate: string;
  /** One line: street and place, as the letter writes it inside the sentence. */
  address: string;
  recipientLines: string[];
  /** For the mailing: where it may go and whether this person wants post instead. */
  email: string | null;
  preferredChannel: string;
  postalCode: string | null;
  /** Groups that ask for a certificate; the suggestion for the activity. */
  requiredBy: string[];
}

/** The club as the letter needs it: letterhead, charitable status and the wording in force. */
export async function letterOrg(db: Db, organizationId: string, withSignature = true): Promise<LetterOrg> {
  const o = await db.selectFrom('organization')
    .select(['name', 'street', 'postal_code', 'city', 'is_demo', 'exemption_kind', 'exemption_office', 'exemption_tax_number', 'exemption_date', 'police_check_letter_template', 'signature_file_id', 'register_number', 'email', 'einvoice_contact_phone'])
    .where('id', '=', organizationId).executeTakeFirstOrThrow();
  const sig = withSignature && o.signature_file_id
    ? await db.selectFrom('file').select('sha256').where('id', '=', o.signature_file_id).where('organization_id', '=', organizationId).executeTakeFirst()
    : undefined;
  const notice = o.exemption_kind === 'feststellung' ? 'Feststellungsbescheid' : 'Freistellungsbescheid';
  const number = o.exemption_tax_number ? `, Steuernummer ${o.exemption_tax_number}` : '';
  return {
    logo: await loadPdfLogo(db, organizationId),
    name: o.name, street: o.street, postalCode: o.postal_code, city: o.city, isDemo: o.is_demo,
    exemption: o.exemption_office && o.exemption_date
      ? `Der Verein verfolgt ausschließlich und unmittelbar gemeinnützige Zwecke; das hat das Finanzamt ${o.exemption_office} mit ${notice} vom ${formatDate(o.exemption_date)}${number} festgestellt.`
      : 'Der Verein verfolgt ausschließlich und unmittelbar gemeinnützige Zwecke.',
    template: o.police_check_letter_template ?? LETTER_TEMPLATE,
    signature: sig ? await getBlob(organizationId, sig.sha256) : null,
    registerNumber: o.register_number,
    email: o.email,
    phone: o.einvoice_contact_phone,
    today: await orgToday(db, organizationId),
  };
}

/**
 * The people for the letters (already checked for access by the caller). The birth date is required: every
 * official form asks for it, and without it the office cannot tell two namesakes apart.
 */
export async function letterPeople(db: Db, organizationId: string, memberIds: string[]): Promise<LetterPerson[]> {
  if (!memberIds.length) return [];
  const rows = await db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id')
    .select(['member.id', 'member.person_id', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.street', 'person.postal_code', 'person.city', 'person.country', 'person.birth_date', 'person.email', 'person.preferred_channel'])
    .where('member.organization_id', '=', organizationId).where('member.id', 'in', memberIds).execute();
  const groups = await sql<{ person_id: string; groups: string[] }>`
    select m.person_id, array_agg(distinct g.name order by g.name) as groups
    from group_membership gm join member m on m.id = gm.member_id join club_group g on g.id = gm.group_id
    where gm.organization_id = ${organizationId} and g.requires_police_check and g.archived_at is null
      and m.person_id = any(${rows.map((r) => r.person_id)}::uuid[])
    group by m.person_id`.execute(db);
  return rows.map((r) => {
    const { name, lines } = personLines(r);
    if (!r.birth_date) throw new Problem(409, 'birth-date-missing', `Für das Bestätigungsschreiben fehlt das Geburtsdatum von ${name}.`, 'Die Behörde braucht es zum Zuordnen. Trag es beim Mitglied ein.');
    return {
      personId: r.person_id, memberId: r.id, name,
      birthDate: r.birth_date,
      address: [r.street, [r.postal_code, r.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      recipientLines: lines, postalCode: r.postal_code,
      email: r.email, preferredChannel: r.preferred_channel,
      requiredBy: groups.rows.find((g) => g.person_id === r.person_id)?.groups ?? [],
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/**
 * The letter on a DIN 5008 sheet: it is at once the written request under § 30a Abs. 2 BZRG, without which no
 * extended certificate is issued, and the proof of the voluntary, charitable purpose that makes the fee go away
 * (Vorbemerkung 1.1.3 of the schedule to § 4 (1) JVKostG). Nothing of it is stored: it says nothing about a
 * certificate, only about the activity.
 */
export function renderLetter(org: LetterOrg, p: LetterPerson, taetigkeit: string): Promise<Buffer> {
  const { doc, done, left, width } = letterhead(org, p.recipientLines, TITLE, [['Datum', formatDate(org.today)]], `${TITLE} – ${p.name}`);
  doc.font('text').fontSize(9).fillColor(MUTED).text(SUBTITLE, left, doc.y + 4, { width });

  const body = fill(org.template, {
    name: p.name,
    geburtsdatum: formatDate(p.birthDate),
    anschrift: p.address,
    taetigkeit,
    verein: org.name,
    freistellung: org.exemption,
  });
  // The template separates paragraphs with a blank line, so no extra paragraph gap on top of it.
  doc.font('text').fontSize(10).fillColor(INK).text(body, left, doc.y + 14, { width, lineGap: 2 });

  // The signature block never slides up into the text: it moves to a second sheet when the room runs out.
  const needed = mm(20);
  if (doc.y + needed > doc.page.height - mm(22)) doc.addPage();
  const y = doc.y + mm(11);
  // Place and date are known, as on the donation receipt; only the signature is left to the board.
  fieldLine(doc, left, y, width * 0.36, 'Ort, Datum', [org.city, formatDate(org.today)].filter(Boolean).join(', '));
  // One wide line, not two. No rule asks for a second signature — § 30a BZRG prescribes no form at all — and
  // where a constitution has two board members sign jointly, both fit on this one.
  if (org.signature) doc.image(org.signature, left + width * 0.46, y - mm(13), { fit: [width * 0.5, mm(12)], valign: 'bottom' });
  fieldLine(doc, left + width * 0.44, y, width * 0.56, 'Unterschrift(en) des Vorstands, ggf. mit Vereinsstempel');

  // Foot on every sheet: the registry office checks who wrote this and needs somewhere to ask back.
  const foot = [
    [org.name, org.street, [org.postalCode, org.city].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
    [org.registerNumber && `Vereinsregister: ${org.registerNumber}`, org.phone && `Telefon ${org.phone}`, org.email].filter(Boolean).join(' · '),
  ].filter(Boolean);
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc.font('text').fontSize(7.5).fillColor(MUTED).text(foot.join('\n'), left, doc.page.height - mm(18), { width, align: 'center', lineBreak: true, height: mm(12) });
  }
  doc.end();
  return done;
}

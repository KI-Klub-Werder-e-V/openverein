import type { DocumentType } from '../../shared/fees.ts';
import { activeContacts } from './externalContacts.ts';
import { addDays, formatDate, todayIn } from '../../shared/dates.ts';
import { loadPdfLogo } from '../files/pdfLogo.ts';
import { personLines } from '../invoices/service.ts';
import { letterhead, mm } from '../letterhead.ts';
import { conditionsForEmail, conditionsForEmails, exampleConditions } from '../mail/conditions.ts';
import { conditionsInText, formattedBody, noConditionsInSubject, renderMail, storedMail, SUBJECT_NO_CONDITIONS } from '../mail/render.ts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql } from 'kysely';
import { z } from 'zod';
import { resolveTxt } from 'node:dns/promises';
import { contributionDunning, customPlaceholders, fill, SYSTEM_TEMPLATES, type SystemTemplateKey } from '../../shared/mail.ts';
import { displayName } from '../../shared/members.ts';
import { audit } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import type { Db } from '../db.ts';
import { notFound, Problem } from '../http/problem.ts';
import { deliveryFromToken, emailHash } from '../mail/worker.ts';
import { mailer, senderOf } from '../mail/transport.ts';
import { baseUrlOf } from '../tenant.ts';
import { applyScope, orgToday, scopePredicate } from '../members/query.ts';
import { fieldsFor } from '../members/custom.ts';
import { can, requireClubWide, requirePermission, restrictedFields, scopeOf, type Actor } from '../policy.ts';

const tags = ['communication'];
const idParam = z.object({ id: z.uuid() });

export const filter = z.object({
  /** all current members, one group, or hand-picked members or contacts */
  mode: z.enum(['all', 'group', 'members', 'contacts']),
  groupId: z.uuid().optional(),
  contactIds: z.array(z.uuid()).min(1).max(5000).optional(),
  memberIds: z.array(z.uuid()).max(5000).optional(),
});
const recipient = z.object({ memberId: z.uuid().nullable(), contactId: z.uuid().optional(), personId: z.uuid(), name: z.string(), email: z.string() });
const exclusion = z.object({ name: z.string(), reason: z.string() });
const memberExclusion = exclusion.extend({ memberId: z.uuid() });
const excluded = z.union([memberExclusion, exclusion.extend({ memberId: z.null(), contactId: z.uuid() })]);
const withoutEmail = z.array(z.object({ memberId: z.uuid(), name: z.string(), letterProblem: z.string().nullable() }));
const recipientsResult = z.object({ withoutEmail, recipients: z.array(recipient), excluded: z.array(excluded) });

const messageInput = z.object({
  bodyHtml: formattedBody,
  subject: z.string().trim().min(1, 'Bitte einen Betreff angeben.').max(200).refine(noConditionsInSubject, SUBJECT_NO_CONDITIONS),
  body: z.string().trim().min(1, 'Bitte einen Text schreiben.').max(50_000).superRefine(conditionsInText),
  category: z.enum(['notice', 'newsletter']).default('notice'),
  filter,
});

const savedSelection = filter.extend({ letterMemberIds: z.array(z.uuid()).optional() }).strict();
const letterHistory = z.object({ memberIds: z.array(z.uuid()), reconstructed: z.boolean() });

const messageDto = z.object({
  letterCount: z.number(),
  bodyHtml: z.string().nullable(),
  id: z.uuid(),
  kind: z.enum(['free', 'invoices', 'donation_receipts', 'mandate_forms', 'mandate_notices', 'prenotifications', 'police_check_letters']),
  category: z.enum(['notice', 'newsletter']),
  subject: z.string(),
  body: z.string(),
  status: z.enum(['sending', 'sent']),
  createdBy: z.string(),
  createdAt: z.string(),
  counts: z.object({ total: z.number(), sent: z.number(), queued: z.number(), failed: z.number() }),
});
const deliveryDto = z.object({ id: z.uuid(), memberId: z.uuid().nullable(), name: z.string(), email: z.string(), status: z.enum(['queued', 'sending', 'sent', 'failed', 'bounced', 'skipped']), error: z.string().nullable(), sentAt: z.string().nullable(), invoiceNumber: z.string().nullable() });

/** Plain-language hints about the sender domain's SPF and DMARC records (DKIM needs the provider's selector, so only a reminder). */
async function dnsHints(address: string) {
  const domain = address.split('@')[1];
  if (!domain) return [];
  const txt = async (name: string) => (await resolveTxt(name).catch(() => [] as string[][])).map((r) => r.join(''));
  const hints: string[] = [];
  const spf = (await txt(domain)).find((r) => r.startsWith('v=spf1'));
  hints.push(spf ? `SPF für ${domain} ist eingerichtet (${spf.slice(0, 80)}). Prüfe, dass Dein Mailserver darin vorkommt.` : `Für ${domain} gibt es keinen SPF-Eintrag. Ohne ihn landen Vereinsmails oft im Spam.`);
  const dmarc = (await txt(`_dmarc.${domain}`)).find((r) => r.startsWith('v=DMARC1'));
  hints.push(dmarc ? `DMARC für ${domain} ist eingerichtet.` : `Für ${domain} gibt es keinen DMARC-Eintrag (_dmarc.${domain}). Große Postfächer verlangen ihn inzwischen.`);
  hints.push('DKIM-Signaturen richtet Dein Mailanbieter ein; frag dort nach, ob sie für diese Absenderadresse aktiv sind.');
  return hints;
}

const TEMPLATE_KEYS = Object.keys(SYSTEM_TEMPLATES) as [SystemTemplateKey, ...SystemTemplateKey[]];

function selectedMembers(db: Db, actor: Actor, f: z.infer<typeof filter>, today: string, asOf?: string) {
  let q = db
    .selectFrom('member')
    .innerJoin('person', 'person.id', 'member.person_id')
    .where('member.organization_id', '=', actor.organizationId)
    // Sending reaches only members the actor may write to (current group members, not last year's).
    .where(applyScope(actor, today, 'write', 'communication'));
  if (f.mode === 'group') {
    if (!f.groupId) throw new Problem(400, 'validation', 'Bitte eine Gruppe wählen.');
    q = q.where(
      asOf
        ? sql<boolean>`exists (select 1 from group_membership gm where gm.member_id = member.id and gm.group_id = ${f.groupId} and gm.valid_from <= ${asOf}::date and (gm.valid_to is null or gm.valid_to >= ${asOf}::date))`
        : scopePredicate([f.groupId], today, 'write'),
    );
  }
  if (f.mode === 'members') q = q.where('member.id', 'in', f.memberIds?.length ? f.memberIds : ['00000000-0000-0000-0000-000000000000']);
  // A selection of contacts holds no members: no letters and no member lookups for it.
  if (f.mode === 'contacts') q = q.where(sql<boolean>`false`);
  return q;
}

/** Recipients with their e-mail, and everyone left out with the reason. Former members never get mail. */
/** `asOf`: membership (and group membership) on that day instead of today, e.g. the day of an assembly. */
export async function resolveRecipients(db: Db, actor: Actor, f: z.infer<typeof filter>, category: 'notice' | 'newsletter', asOf?: string) {
  if (restrictedFields(actor).has('email')) throw new Problem(403, 'forbidden', 'Dafür fehlt Dir die Berechtigung.', 'Du darfst keine E-Mail-Adressen sehen.', { permission: 'members.field.email' });
  const today = await orgToday(db, actor.organizationId);
  const external = f.mode === 'contacts';
  if (external) {
    requireClubWide(actor, 'communication', 'write');
    if (!f.contactIds?.length) throw new Problem(400, 'validation', 'Bitte wähle Kontakte aus.');
  }
  const rows = external
    ? await activeContacts(db, actor).where('person.id', 'in', f.contactIds!)
      .select(['person.id', 'person.id as person_id', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.email', 'person.preferred_channel'])
      .orderBy('person.id').execute().then(rows => rows.map(r => ({ ...r, status: null, join_date: null, exit_date: null })))
    : await selectedMembers(db, actor, f, today, asOf)
      .select(['member.id', 'member.person_id', 'member.status', 'member.join_date', 'member.exit_date', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.email', 'person.preferred_channel'])
      .orderBy('person.last_name').orderBy('person.first_name').execute();
  // Unsubscribing stops newsletters; club notices (invitations, invoices) stop only for undeliverable addresses.
  let sq = db.selectFrom('suppression').select('email_hash').where('organization_id', '=', actor.organizationId);
  if (category === 'notice') sq = sq.where('reason', 'in', ['bounce', 'manual']);
  const suppressed = new Set((await sq.execute()).map((s) => s.email_hash));
  const recipients: z.infer<typeof recipient>[] = [];
  const out: z.infer<typeof excluded>[] = [];
  const missingEmail: { memberId: string; name: string }[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const name = displayName({ kind: r.kind, firstName: r.first_name, lastName: r.last_name, companyName: r.company_name });
    const target = external ? { memberId: null, contactId: r.id } : { memberId: r.id };
    const member = r.status === null || (asOf ? !!r.join_date && r.join_date <= asOf && (!r.exit_date || r.exit_date >= asOf) : ['active', 'future', 'resigned'].includes(r.status));
    if (!external && member && !r.email) missingEmail.push({ memberId: r.id, name });
    const reason =
      !member ? 'kein aktuelles Mitglied'
      : !r.email ? 'keine E-Mail-Adresse'
      : category === 'newsletter' && r.preferred_channel === 'none' ? 'möchte keine Post'
      : suppressed.has(emailHash(r.email)) ? 'Adresse gesperrt (abgemeldet oder unzustellbar)'
      : seen.has(r.email.toLowerCase()) ? (external ? 'gleiche Adresse wie ein anderer Kontakt' : 'gleiche Adresse wie ein anderes Mitglied')
      : null;
    if (reason) out.push({ ...target, name, reason });
    else {
      seen.add(r.email!.toLowerCase());
      recipients.push({ ...target, personId: r.person_id, name, email: r.email! });
    }
  }
  return { recipients, excluded: out, missingEmail };
}


export async function createMessage(tx: Db, actor: Actor, v: { kind: 'free' | 'invoices' | 'donation_receipts' | 'mandate_forms' | 'mandate_notices' | 'prenotifications' | 'police_check_letters'; category: 'notice' | 'newsletter'; subject: string; body: string; bodyHtml?: string | null; filter: unknown }, recipients: { personId: string; memberId: string | null; email: string; invoiceId?: string; donationReceiptId?: string }[]) {
  const m = await tx
    .insertInto('message')
    .values({ organization_id: actor.organizationId, kind: v.kind, category: v.category, subject: v.subject, ...storedMail(v.body, v.bodyHtml), recipient_filter: JSON.stringify(v.filter), created_by: actor.userId, created_by_label: actor.kind === 'token' ? `API: ${actor.name}` : actor.name })
    .returning('id')
    .executeTakeFirstOrThrow();
  for (const r of recipients) {
    await tx.insertInto('delivery').values({ organization_id: actor.organizationId, message_id: m.id, person_id: r.personId, member_id: r.memberId, email: r.email, invoice_id: r.invoiceId ?? null, donation_receipt_id: r.donationReceiptId ?? null }).execute();
  }
  // Audit the action and the count, not the addresses.
  await audit(tx, actor.organizationId, actor, { action: 'message.sent', entityType: 'message', entityId: m.id, diff: { subject: [null, v.subject], recipients: [null, recipients.length], category: [null, v.category] } });
  return m.id;
}

const letterSelection = messageInput.pick({ filter: true });

async function letterRecipients(db: Db, actor: Actor, input: z.infer<typeof letterSelection>, sentAt?: Date) {
  requirePermission(actor, 'communication', 'write');
  requirePermission(actor, 'members', 'read');
  const today = await orgToday(db, actor.organizationId);
  const asOf = sentAt ? todayIn((await db.selectFrom('organization').select('time_zone').where('id', '=', actor.organizationId).executeTakeFirstOrThrow()).time_zone, sentAt) : undefined;
  let query = selectedMembers(db, actor, input.filter, today, asOf).where(applyScope(actor, today, 'read'));
  if (sentAt) query = query.where('member.created_at', '<=', sentAt);
  const rows = await query
    .select(['member.id', 'member.membership_number', 'member.status', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name',
      'person.street', 'person.postal_code', 'person.city', 'person.country', 'person.preferred_channel', 'person.custom', 'person.email'])
    .orderBy('person.postal_code').orderBy('person.last_name').orderBy('person.first_name').orderBy('member.id').execute();
  const recipients: typeof rows = [];
  const skipped: z.infer<typeof memberExclusion>[] = [];
  for (const r of rows) {
    const reason = !['active', 'future', 'resigned'].includes(r.status) ? 'kein aktuelles Mitglied'
      : r.preferred_channel === 'none' ? 'möchte keine Post'
      : !r.street?.trim() || !r.postal_code?.trim() || !r.city?.trim() ? 'Anschrift unvollständig'
      : null;
    if (reason) skipped.push({ memberId: r.id, name: personLines(r).name, reason });
    else recipients.push(r);
  }
  return { recipients, excluded: skipped, today };
}

export const messageRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  const resolve = async (actor: Actor, f: z.infer<typeof filter>, category: 'notice' | 'newsletter') => {
    const { recipients, excluded, missingEmail } = await resolveRecipients(db, actor, f, category);
    const problems = new Map<string, string | null>();
    if (missingEmail.length && can(actor, 'members', 'read')) {
      const selection = await letterRecipients(db, actor, { filter: { mode: 'members', memberIds: missingEmail.map((m) => m.memberId) } });
      for (const r of selection.recipients) if (!r.email) problems.set(r.id, null);
      for (const r of selection.excluded) problems.set(r.memberId, r.reason);
    }
    const withoutEmail = missingEmail.map((m) => ({
      ...m, letterProblem: problems.has(m.memberId) ? problems.get(m.memberId)! : 'Anschrift nicht verfügbar',
    }));
    return { recipients, excluded, withoutEmail };
  };

  app.post('/messages/recipients', { schema: { tags, summary: 'Empfänger:innen ermitteln (mit Ausschlüssen und Gründen)', body: z.object({ filter, category: z.enum(['notice', 'newsletter']).default('notice') }), response: { 200: recipientsResult } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    return resolve(actor, req.body.filter, req.body.category);
  });

  app.post('/messages/letter-recipients', { schema: { tags, summary: 'Briefempfänger:innen und Ausschlüsse ermitteln', body: letterSelection,
    response: { 200: z.object({ recipients: z.array(z.object({ memberId: z.uuid(), name: z.string(), number: z.string() })), excluded: z.array(memberExclusion) }) } } }, async (req) => {
    const { recipients, excluded } = await letterRecipients(db, requireActor(req), req.body);
    return { recipients: recipients.map((r) => ({ memberId: r.id, name: personLines(r).name, number: r.membership_number })), excluded };
  });

  app.post('/messages/letters.pdf', { schema: { tags, summary: 'Entwurf als Einzel- oder Serienbrief drucken',
    body: messageInput.pick({ subject: true, body: true, bodyHtml: true }).extend({ onlyWithoutEmail: z.boolean().optional(), memberIds: z.array(z.uuid()).min(1).max(5000, 'Bitte wähle höchstens 5.000 Briefe auf einmal aus.') }) } }, async (req, reply) => {
    const actor = requireActor(req);
    const { subject, body, bodyHtml, memberIds } = req.body;
    const { recipients, today } = await letterRecipients(db, actor, { filter: { mode: 'members', memberIds } });
    if (req.body.onlyWithoutEmail && restrictedFields(actor).has('email')) throw new Problem(403, 'forbidden', 'Du darfst keine E-Mail-Adressen sehen.');
    if (recipients.length !== new Set(memberIds).size || (req.body.onlyWithoutEmail && recipients.some((r) => r.email))) throw new Problem(400, 'letter-selection', 'Bitte prüfe die Briefauswahl erneut.');
    const org = await db.selectFrom('organization').select(['name', 'street', 'postal_code as postalCode', 'city', 'is_demo as isDemo', 'hostname'])
      .where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    if (!org.street?.trim() || !org.postalCode?.trim() || !org.city?.trim()) throw new Problem(400, 'sender-address', 'Bitte ergänze die Anschrift des Vereins in den Einstellungen.');
    const sender = { ...org, logo: await loadPdfLogo(db, actor.organizationId) };
    const fields = await fieldsFor(db, actor);
    const conditional = (bodyHtml || body).includes('#wenn') && !restrictedFields(actor).has('email');
    const lookup = conditional ? await conditionsForEmails(db, actor.organizationId, recipients.map(r => r.email), today) : undefined;
    // Bound the total work even if many placeholders expand into long text.
    let remainingCharacters = 5_000_000;
    let document: ReturnType<typeof letterhead> | undefined;
    for (const r of recipients) {
      const { name, lines } = personLines(r);
      const values = { name, vorname: r.first_name ?? r.company_name ?? '', nachname: r.last_name ?? '', mitgliedsnummer: r.membership_number,
        verein: org.name, portal: `${baseUrlOf(org)}/portal/anmelden`, ...customPlaceholders(fields, r.custom) };
      const title = fill(subject, values);
      const conditions = lookup?.(r.email);
      const { text } = renderMail(body, bodyHtml, values, conditions);
      remainingCharacters -= title.length + text.length;
      if (remainingCharacters < 0) throw new Problem(400, 'letter-size', 'Der Briefstapel ist zu groß. Bitte wähle weniger Mitglieder aus.');
      if (!document) document = letterhead(sender, lines, title, [['Ort', org.city], ['Datum', formatDate(today)]], 'Vereinspost');
      else document.nextLetter(lines, title);
      const { doc, left, width } = document;
      doc.font('text').fontSize(11).text(text, left, doc.y + mm(6), { width, lineGap: 3 });
    }
    if (!document) throw new Problem(400, 'no-recipients', 'Bitte wähle mindestens ein Mitglied aus.');
    document.doc.end();
    const pdf = await document.done;
    await audit(db, actor.organizationId, actor, { action: 'message.letters', entityType: 'message', diff: { count: [null, recipients.length] } });
    return reply.type('application/pdf').header('cache-control', 'private, no-store').header('content-disposition', 'inline; filename="Vereinspost.pdf"').send(pdf);
  });

  app.post('/messages/preview', { schema: { tags, summary: 'Betreff und Text für ein Mitglied oder einen Kontakt einsetzen', body: z.object({ subject: z.string().max(200), body: z.string().max(50_000), bodyHtml: z.string().max(100_000).nullish(), memberId: z.uuid().optional(), contactId: z.uuid().optional() }), response: { 200: z.object({ subject: z.string(), body: z.string(), html: z.string() }) } } }, async (req) => {
    const actor = requireActor(req);
    if (req.body.memberId || !can(actor, 'settings', 'write')) requirePermission(actor, 'communication', 'write');
    const preview = (values: Parameters<typeof renderMail>[2], conditions: Parameters<typeof renderMail>[3]) => {
      const { text, html } = renderMail(req.body.body, req.body.bodyHtml, values, conditions);
      return { subject: fill(req.body.subject, values), body: text, html };
    };
    if (req.body.contactId) {
      requireClubWide(actor, 'communication', 'write');
      const p = await activeContacts(db, actor).innerJoin('organization', 'organization.id', 'person.organization_id')
        .select(['person.first_name', 'person.last_name', 'person.company_name', 'person.email', 'organization.name', 'organization.hostname'])
        .where('person.id', '=', req.body.contactId).executeTakeFirst();
      if (!p) throw notFound('Kontakt');
      return preview({
        vorname: p.first_name ?? p.company_name ?? '', nachname: p.last_name ?? '',
        name: p.company_name ?? [p.first_name, p.last_name].filter(Boolean).join(' '),
        mitgliedsnummer: '', verein: p.name, portal: `${baseUrlOf({ hostname: p.hostname })}/portal/anmelden`,
      }, await conditionsForEmail(db, actor.organizationId, p.email));
    }
    // A sample recipient meets the conditions the way the club's own switches say; a member the way they would get the mail.
    if (!req.body.memberId) return preview({ vorname: 'Mia', nachname: 'Muster', name: 'Mia Muster', verein: 'Beispielverein', mitgliedsnummer: '1001', betrag: '25,00 €',
      beitragsreferenz: 'B-123456789ABC', beitragszeitraum: '01.01.2027–31.12.2027', faellig: '15.03.2027',
      einzugsdatum: '16.03.2027', mandatsreferenz: '1001-1', glaeubiger_id: 'DE98ZZZ09999999999',
      rechnungsnummer: 'R-1001', portal: 'https://example.org/portal', link: 'https://example.org/', code: '123456' }, await exampleConditions(db, actor.organizationId));
    const today = await orgToday(db, actor.organizationId);
    const m = await db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id').innerJoin('organization', 'organization.id', 'member.organization_id')
      .select(['person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.custom', 'member.membership_number', 'organization.name as org', 'organization.hostname as hostname', 'person.email'])
      .where('member.id', '=', req.body.memberId).where('member.organization_id', '=', actor.organizationId).where(applyScope(actor, today, 'read', 'communication')).executeTakeFirst();
    if (!m) throw notFound('Mitglied');
    const values = { vorname: m.first_name ?? m.company_name ?? '', nachname: m.last_name ?? '', name: m.kind === 'organisation' ? (m.company_name ?? '') : [m.first_name, m.last_name].filter(Boolean).join(' '), mitgliedsnummer: m.membership_number, verein: m.org, portal: `${baseUrlOf({ hostname: m.hostname })}/portal/anmelden`, rechnungsnummer: 'R-0000-00000', betrag: '0,00 €', ...customPlaceholders(await fieldsFor(db, actor), m.custom) };
    return preview(values, await conditionsForEmail(db, actor.organizationId, m.email));
  });



  app.post('/messages', { schema: { tags, summary: 'E-Mail an die Empfänger:innen senden (über die Warteschlange)', body: messageInput, response: { 201: messageDto.extend({ withoutEmail }) } } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    const { recipients, withoutEmail } = await resolve(actor, req.body.filter, req.body.category);
    if (recipients.length === 0) throw new Problem(400, 'no-recipients', 'Niemand würde diese E-Mail bekommen.', 'Prüfe die Auswahl und die ausgeschlossenen Mitglieder.');
    const letterMemberIds = withoutEmail.filter((r) => !r.letterProblem).map((r) => r.memberId);
    const selection = { ...req.body.filter, letterMemberIds };
    const id = await db.transaction().execute((tx) => createMessage(tx, actor, { kind: 'free', ...req.body, filter: selection }, recipients.map((r) => ({ personId: r.personId, memberId: r.memberId, email: r.email }))));
    reply.status(201);
    return { ...await dto(actor, id), withoutEmail };
  });

  app.post(
    '/invoices/send-mail',
    {
      schema: {
        tags,
        summary: 'Rechnungen per E-Mail mit PDF verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Ausdrucken gelistet',
        body: z.object({
          invoiceIds: z.array(z.uuid()).max(5000).optional(),
          feeRunId: z.uuid().optional(),
          template: z.enum(['invoice', 'dunning']).default('invoice'),
          subject: z.string().trim().min(1).max(200).refine(noConditionsInSubject, SUBJECT_NO_CONDITIONS).optional(),
          body: z.string().trim().min(1).max(20_000).superRefine(conditionsInText).optional(),
          bodyHtml: formattedBody,
          /** Without it, invoices that already went out by e-mail with this text (for dunning: at their current level) are left out. */
          resend: z.boolean().default(false),
        }),
        response: { 201: z.object({ messages: z.array(messageDto), sent: z.number(), alreadySent: z.number(), expired: z.array(z.object({ number: z.string(), name: z.string() })), toPrint: z.array(z.object({ invoiceId: z.uuid(), number: z.string(), name: z.string(), reason: z.string() })) }) },
      },
    },
    async (req, reply) => {
      const actor = requireActor(req);
      requirePermission(actor, 'communication', 'write');
      requirePermission(actor, 'invoices', 'read');
      if (scopeOf(actor, 'invoices', 'read') !== null || scopeOf(actor, 'communication', 'write') !== null) throw new Problem(403, 'forbidden', 'Dafür fehlt Dir die Berechtigung.', undefined, { permission: 'invoices:read (ganzer Verein)' });
      if (!req.body.invoiceIds?.length && !req.body.feeRunId) throw new Problem(400, 'validation', 'Bitte Rechnungen oder einen Beitragslauf angeben.');
      let q = db
        .selectFrom('invoice')
        .innerJoin('person', 'person.id', 'invoice.recipient_person_id')
        .leftJoin('invoice_einvoice', 'invoice_einvoice.invoice_id', 'invoice.id')
        .select(['invoice.document_type', 'invoice.id', 'invoice.number', 'invoice.member_id', 'invoice.status', 'invoice.recipient_person_id', 'person.email', 'person.preferred_channel', 'person.einvoice_address', 'invoice.recipient', 'invoice_einvoice.invoice_id as einvoiced'])
        .where('invoice.organization_id', '=', actor.organizationId)
        .where('invoice.kind', '!=', 'cancellation');
      q = req.body.feeRunId ? q.where('invoice.fee_run_id', '=', req.body.feeRunId) : q.where('invoice.id', 'in', req.body.invoiceIds!);
      // Dunning mails only make sense for invoices that are still open.
      if (req.body.template === 'dunning') q = q.where('invoice.status', 'in', ['open', 'partially_paid']);
      else q = q.where('invoice.document_type', '!=', 'none');
      const rows = await q.orderBy('invoice.number').execute();
      const suppressed = new Set((await db.selectFrom('suppression').select('email_hash').where('organization_id', '=', actor.organizationId).where('reason', 'in', ['bounce', 'manual']).execute()).map((s) => s.email_hash));
      // One invoice mailing at a time per club: the "already sent" check and the new deliveries are one step,
      // so two people sending the same invoices at once do not both send them (Codex review of #7).
      const { ids, sent, alreadySent, expired, toPrint } = await db.transaction().execute(async (tx) => {
        await sql`select pg_advisory_xact_lock(hashtext(${`invoice-mail:${actor.organizationId}`}))`.execute(tx);
        const mailed = new Set(
          !rows.length
            ? []
            : (await tx.selectFrom('delivery').innerJoin('message', 'message.id', 'delivery.message_id').select('delivery.invoice_id').where('delivery.invoice_id', 'in', rows.map((r) => r.id)).where('delivery.status', 'in', req.body.resend ? ['queued', 'sending'] : ['queued', 'sending', 'sent']).where(sql<boolean>`message.recipient_filter->>'template' = ${req.body.template}`)
                // A dunning mail renders the latest level when the worker claims it. A sent one counts only for the level it
                // carried (claimed after that level was applied), so the next level can go out; one still waiting always blocks.
                .$if(req.body.template === 'dunning', (w) => w.where(sql<boolean>`(delivery.status <> 'sent' or coalesce(delivery.claimed_at, delivery.created_at) > coalesce((select max(e.created_at) from dunning_event e where e.invoice_id = delivery.invoice_id), '-infinity'))`))
                .execute()).map((r) => r.invoice_id),
        );
        let alreadySent = 0;
        const expired: { number: string; name: string }[] = [];
        const needsNotice = req.body.template !== 'dunning' && rows.some(r => r.document_type === 'sepa');
        const earliest = needsNotice ? addDays(await orgToday(tx, actor.organizationId),
          (await tx.selectFrom('organization').select('prenotification_days').where('id', '=', actor.organizationId).executeTakeFirstOrThrow()).prenotification_days) : null;
        const toPrint: { invoiceId: string; number: string; name: string; reason: string }[] = [];
        const send: { documentType: DocumentType; personId: string; memberId: string | null; email: string; invoiceId: string }[] = [];
        for (const r of rows) {
          if (mailed.has(r.id)) {
            alreadySent++;
            continue;
          }
          const name = (r.recipient as { recipient: { name: string } } | null)?.recipient.name ?? '';
          if (r.status === 'draft' || r.status === 'cancelled' || !r.number) continue;
          if (earliest && r.document_type === 'sepa' && ((r.recipient as { debitDate?: string })?.debitDate ?? '') < earliest) {
            expired.push({ number: r.number, name });
            continue;
          }
          // An e-invoice goes to the recipient's e-invoice mailbox (BT-49) when that is an e-mail address; a letter cannot carry it.
          const einvoiceTo = r.einvoiced && r.einvoice_address?.includes('@') ? r.einvoice_address : null;
          const email = einvoiceTo ?? r.email;
          const reason = !einvoiceTo && r.preferred_channel === 'letter' ? 'bevorzugt Brief' : !email ? 'keine E-Mail-Adresse' : suppressed.has(emailHash(email)) ? 'Adresse unzustellbar' : null;
          if (reason) toPrint.push({ invoiceId: r.id, number: r.number, name, reason });
          else send.push({ documentType: r.document_type, personId: r.recipient_person_id, memberId: r.member_id, email: email!, invoiceId: r.id });
        }
        // One delivery per person and message: several invoices for one person go out as separate messages.
        const batches: (typeof send)[] = [];
        for (const s of send) {
          const batch = batches.find((b) => b[0]!.documentType === s.documentType && !b.some((x) => x.personId === s.personId));
          if (batch) batch.push(s);
          else batches.push([s]);
        }
        const ids: string[] = [];
        const templates = await tx.selectFrom('mail_template').select(['key', 'subject', 'body', 'body_html'])
          .where('organization_id', '=', actor.organizationId).where('key', 'in', [req.body.template, 'fee_notice', 'fee_sepa']).execute();
        for (const b of batches) {
          const type = b[0]!.documentType;
          const key = req.body.template === 'dunning' || type === 'invoice' ? req.body.template : type === 'sepa' ? 'fee_sepa' : 'fee_notice';
          const own = templates.find(t => t.key === key);
          const text = own ?? (key === 'dunning' && type !== 'invoice' ? contributionDunning : SYSTEM_TEMPLATES[key]);
          const content = type === 'invoice' || key === 'dunning'
            ? { subject: req.body.subject ?? text.subject, body: req.body.body ?? text.body, bodyHtml: req.body.bodyHtml ?? (req.body.body === undefined ? own?.body_html : null) }
            : { subject: text.subject, body: text.body, bodyHtml: own?.body_html };
          const id = await createMessage(tx, actor, { kind: 'invoices', category: 'notice', ...content, filter: { template: req.body.template, invoiceIds: b.map((x) => x.invoiceId) } }, b);
          ids.push(id);
        }
        return { ids, sent: send.length, alreadySent, expired, toPrint };
      });
      reply.status(201);
      return { messages: await Promise.all(ids.map((id) => dto(actor, id))), sent, alreadySent, expired, toPrint };
    },
  );

  const templateDto = z.object({ bodyHtml: z.string().nullable(), id: z.string(), key: z.enum(TEMPLATE_KEYS).nullable(), name: z.string(), subject: z.string(), body: z.string(), category: z.enum(['notice', 'newsletter']), custom: z.boolean() });
  const templateInput = z.object({ bodyHtml: formattedBody, name: z.string().trim().min(1).max(100), subject: z.string().trim().min(1).max(200).refine(noConditionsInSubject, SUBJECT_NO_CONDITIONS), body: z.string().trim().min(1).max(50_000).superRefine(conditionsInText), category: z.enum(['notice', 'newsletter']).default('notice') });
  const templateId = z.object({ id: z.union([z.enum(TEMPLATE_KEYS), z.uuid()]) });
  const isKey = (id: string): id is SystemTemplateKey => id in SYSTEM_TEMPLATES;

  app.get('/mail-templates', { schema: { tags, summary: 'Vorlagen: eigene und System-Texte (Rechnung, Mahnung, Einladung, SEPA-Mandat)', response: { 200: z.array(templateDto) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'read');
    const rows = await db.selectFrom('mail_template').selectAll().where('organization_id', '=', actor.organizationId).orderBy('name').execute();
    const system = (Object.keys(SYSTEM_TEMPLATES) as SystemTemplateKey[]).map((key) => {
      const own = rows.find((r) => r.key === key);
      return { id: key, key, name: SYSTEM_TEMPLATES[key].name, subject: own?.subject ?? SYSTEM_TEMPLATES[key].subject, bodyHtml: own?.body_html ?? null, body: own?.body ?? SYSTEM_TEMPLATES[key].body, category: 'notice' as const, custom: !!own };
    });
    return [...system, ...rows.filter((r) => !r.key).map((r) => ({ id: r.id, key: null, name: r.name, subject: r.subject, bodyHtml: r.body_html, body: r.body, category: r.category, custom: true }))];
  });

  app.post('/mail-templates', { schema: { tags, summary: 'Eigene Vorlage anlegen', body: templateInput, response: { 201: templateDto } } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    const t = await db.transaction().execute(async (tx) => {
      const t = await tx.insertInto('mail_template').values({ organization_id: actor.organizationId, name: req.body.name, subject: req.body.subject, category: req.body.category, ...storedMail(req.body.body, req.body.bodyHtml) }).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'mail_template.created', entityType: 'mail_template', entityId: t.id, diff: { name: [null, t.name] } });
      return t;
    });
    reply.status(201);
    return { id: t.id, key: null, name: t.name, subject: t.subject, bodyHtml: t.body_html, body: t.body, category: t.category, custom: true };
  });

  /** System texts (id = 'invoice' | 'dunning' | 'invitation') belong to the club settings. */
  app.put('/mail-templates/:id', { schema: { tags, summary: 'Vorlage oder System-Text ändern', params: templateId, body: templateInput, response: { 200: templateDto } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    const id = req.params.id;
    if (isKey(id)) requirePermission(actor, 'settings', 'write');
    const v = { name: isKey(id) ? SYSTEM_TEMPLATES[id].name : req.body.name, subject: req.body.subject, ...storedMail(req.body.body, req.body.bodyHtml), category: isKey(id) ? ('notice' as const) : req.body.category, updated_at: new Date() };
    const t = await db.transaction().execute(async (tx) => {
      const t = isKey(id)
        ? await tx.insertInto('mail_template').values({ organization_id: actor.organizationId, key: id, ...v }).onConflict((oc) => oc.columns(['organization_id', 'key']).doUpdateSet(v)).returningAll().executeTakeFirstOrThrow()
        : await tx.updateTable('mail_template').set(v).where('id', '=', id).where('organization_id', '=', actor.organizationId).where('key', 'is', null).returningAll().executeTakeFirst();
      if (!t) throw notFound('Vorlage');
      await audit(tx, actor.organizationId, actor, { action: 'mail_template.updated', entityType: 'mail_template', entityId: t.id, diff: { name: [null, t.name] } });
      return t;
    });
    return { id: isKey(id) ? id : t.id, key: isKey(id) ? id : null, name: t.name, subject: t.subject, bodyHtml: t.body_html, body: t.body, category: t.category, custom: true };
  });

  app.delete('/mail-templates/:id', { schema: { tags, summary: 'Vorlage löschen; bei System-Texten gilt danach wieder der Standardtext', params: templateId, response: { 204: z.null() } } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    const id = req.params.id;
    if (isKey(id)) requirePermission(actor, 'settings', 'write');
    await db.transaction().execute(async (tx) => {
      const q = tx.deleteFrom('mail_template').where('organization_id', '=', actor.organizationId);
      const r = await (isKey(id) ? q.where('key', '=', id) : q.where('id', '=', id).where('key', 'is', null)).executeTakeFirst();
      if (!Number(r.numDeletedRows) && !isKey(id)) throw notFound('Vorlage');
      await audit(tx, actor.organizationId, actor, { action: 'mail_template.deleted', entityType: 'mail_template', entityId: isKey(id) ? null : id, diff: { template: [id, null] } });
    });
    reply.status(204);
    return null;
  });

  const unscopedOnly = (actor: Actor) => {
    if (scopeOf(actor, 'communication', 'write') !== null) throw new Problem(403, 'forbidden', 'Dafür fehlt Dir die Berechtigung.', undefined, { permission: 'communication:write (ganzer Verein)' });
  };

  app.post('/deliveries/:id/bounce', { schema: { tags, summary: 'Zustellung von Hand als unzustellbar markieren (sperrt die Adresse)', params: idParam, body: z.object({}).optional(), response: { 200: z.object({ ok: z.boolean() }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    unscopedOnly(actor);
    await db.transaction().execute(async (tx) => {
      const d = await tx.updateTable('delivery').set({ status: 'bounced', error: 'von Hand als unzustellbar markiert' }).where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).returning(['email']).executeTakeFirst();
      if (!d) throw notFound('Zustellung');
      await tx.insertInto('suppression').values({ organization_id: actor.organizationId, email_hash: emailHash(d.email), reason: 'manual' }).onConflict((oc) => oc.doNothing()).execute();
      await audit(tx, actor.organizationId, actor, { action: 'mail.bounced_manually', entityType: 'delivery', entityId: req.params.id });
    });
    return { ok: true };
  });

  app.post('/mail/unblock', { schema: { tags, summary: 'Gesperrte Adresse wieder freigeben (z. B. nachdem das Postfach korrigiert ist); Abmeldungen bleiben bestehen', body: z.object({ email: z.email() }), response: { 200: z.object({ removed: z.boolean() }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'write');
    unscopedOnly(actor);
    const removed = await db.transaction().execute(async (tx) => {
      const r = await tx.deleteFrom('suppression').where('organization_id', '=', actor.organizationId).where('email_hash', '=', emailHash(req.body.email)).where('reason', '!=', 'unsubscribe').executeTakeFirst();
      await audit(tx, actor.organizationId, actor, { action: 'mail.unblocked', entityType: 'suppression', entityId: null });
      return Number(r.numDeletedRows) > 0;
    });
    return { removed };
  });

  async function dto(actor: Actor, id: string) {
    const m = await db.selectFrom('message').selectAll().where('id', '=', id).where('organization_id', '=', actor.organizationId).executeTakeFirst();
    if (!m) throw notFound('Nachricht');
    const c = await db.selectFrom('delivery').select(['status', sql<number>`count(*)::int`.as('n')]).where('message_id', '=', id).groupBy('status').execute();
    const n = (s: string[]) => c.filter((x) => s.includes(x.status)).reduce((a, x) => a + x.n, 0);
    return {
      id: m.id,
      kind: m.kind,
      letterCount: (m.recipient_filter as { letterMemberIds?: string[] } | null)?.letterMemberIds?.length ?? 0,
      category: m.category,
      subject: m.subject,
      body: m.body, bodyHtml: m.body_html,
      status: m.status,
      createdBy: m.created_by_label,
      createdAt: m.created_at.toISOString(),
      counts: { total: n(['queued', 'sending', 'sent', 'failed', 'bounced']), sent: n(['sent']), queued: n(['queued', 'sending']), failed: n(['failed', 'bounced']) },
    };
  }

  app.get('/messages/status', { schema: { tags, summary: 'Ob der Versand gerade pausiert ist (und warum)', response: { 200: z.object({ mailPausedReason: z.string().nullable() }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'read');
    const o = await db.selectFrom('organization').select('mail_paused_reason').where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    return { mailPausedReason: o.mail_paused_reason };
  });

  app.get('/messages', { schema: { tags, summary: 'Versendete E-Mails', response: { 200: z.array(messageDto) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'read');
    let q = db.selectFrom('message').select('id').where('organization_id', '=', actor.organizationId);
    // Scoped users see what they sent themselves.
    if (scopeOf(actor, 'communication', 'read') !== null) q = q.where('created_by', '=', actor.userId);
    const ids = await q.orderBy('created_at', 'desc').limit(100).execute();
    return Promise.all(ids.map((r) => dto(actor, r.id)));
  });

  app.get('/messages/:id', { schema: { tags, summary: 'Nachricht mit Zustellprotokoll', params: idParam, response: { 200: messageDto.extend({ deliveries: z.array(deliveryDto), letters: letterHistory.nullable() }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'read');
    const m = await dto(actor, req.params.id);
    const row = await db.selectFrom('message').select(['created_by', 'created_at', 'recipient_filter'])
      .where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).executeTakeFirstOrThrow();
    if (scopeOf(actor, 'communication', 'read') !== null && row.created_by !== actor.userId) throw notFound('Nachricht');
    const hide = restrictedFields(actor).has('email');
    const deliveries = await db
      .selectFrom('delivery')
      .innerJoin('person', 'person.id', 'delivery.person_id')
      .leftJoin('invoice', 'invoice.id', 'delivery.invoice_id')
      .select(['delivery.id', 'delivery.member_id', 'delivery.email', 'delivery.status', 'delivery.error', 'delivery.sent_at', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'invoice.number'])
      .where('delivery.message_id', '=', req.params.id)
      .orderBy('person.last_name')
      .execute();
    let letters: z.infer<typeof letterHistory> | null = null;
    const saved = savedSelection.safeParse(row.recipient_filter);
    if (m.kind === 'free' && saved.success && !hide && can(actor, 'communication', 'write') && can(actor, 'members', 'read')) {
      const ids = saved.data.letterMemberIds;
      if (ids === undefined || ids.length) {
        // Older messages only recorded the filter. Never include a member who already received the mail.
        const selection = ids ? await letterRecipients(db, actor, { filter: { mode: 'members', memberIds: ids } })
          : await letterRecipients(db, actor, { filter: saved.data }, row.created_at);
        const mailed = new Set(deliveries.map((d) => d.member_id));
        const memberIds = selection.recipients.filter((r) => !mailed.has(r.id) && (ids !== undefined || !r.email)).map((r) => r.id);
        if (memberIds.length) letters = { memberIds, reconstructed: ids === undefined };
      }
    }
    return { ...m, letters, deliveries: deliveries.map((d) => ({ id: d.id, memberId: d.member_id, name: displayName({ kind: d.kind, firstName: d.first_name, lastName: d.last_name, companyName: d.company_name }), email: hide ? '•••' : d.email, status: d.status, error: hide ? (d.error ? 'Fehler (Details nur mit Recht auf E-Mail-Adressen)' : null) : d.error, sentAt: d.sent_at?.toISOString() ?? null, invoiceNumber: d.number })) };
  });

  app.get('/members/:id/deliveries', { schema: { tags, summary: 'E-Mails an ein Mitglied', params: idParam, response: { 200: z.array(z.object({ messageId: z.uuid(), subject: z.string(), status: z.string(), at: z.string() })) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'communication', 'read');
    const today = await orgToday(db, actor.organizationId);
    const ok = await db.selectFrom('member').select('id').where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).where(applyScope(actor, today, 'read', 'communication')).executeTakeFirst();
    if (!ok) throw notFound('Mitglied');
    const rows = await db.selectFrom('delivery').innerJoin('message', 'message.id', 'delivery.message_id').select(['message.id', 'message.subject', 'delivery.status', 'delivery.created_at']).where('delivery.member_id', '=', req.params.id).orderBy('delivery.created_at', 'desc').limit(50).execute();
    return rows.map((r) => ({ messageId: r.id, subject: r.subject, status: r.status, at: r.created_at.toISOString() }));
  });

  app.post('/mail/test', { config: { agent: { modules: ['settings'] } }, schema: { tags, summary: 'Test-E-Mail an Dich selbst schicken (prüft die SMTP-Einstellungen, mit SPF- und DMARC-Hinweisen)', body: z.object({}).optional(), response: { 200: z.object({ to: z.string(), messageId: z.string().nullable(), hints: z.array(z.string()) }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    if (actor.kind !== 'user') throw new Problem(400, 'not-a-user', 'Nur für angemeldete Zugänge.');
    const user = await db.selectFrom('app_user').select('email').where('id', '=', actor.id).executeTakeFirstOrThrow();
    const org = await db.selectFrom('organization').selectAll().where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    const sender = senderOf(org);
    try {
      const info = await mailer().sendMail({ from: { name: sender.name, address: sender.address }, to: user.email, subject: `Test von OpenVerein (${org.name})`, text: 'Diese E-Mail zeigt: Der Versand aus OpenVerein funktioniert.' });
      return { to: user.email, messageId: info.messageId ?? null, hints: await dnsHints(sender.address) };
    } catch (err) {
      throw new Problem(502, 'smtp', 'Der Mailserver hat die Test-E-Mail nicht angenommen.', String((err as Error).message).slice(0, 300));
    }
  });

  async function unsubscribe(token: string) {
    const id = deliveryFromToken(token);
    const d = id ? await db.selectFrom('delivery').select(['organization_id', 'email']).where('id', '=', id).executeTakeFirst() : undefined;
    if (!id || !d) throw new Problem(400, 'invalid-token', 'Dieser Abmeldelink ist ungültig.');
    await db.transaction().execute(async (tx) => {
      await tx.insertInto('suppression').values({ organization_id: d.organization_id, email_hash: emailHash(d.email), reason: 'unsubscribe' }).onConflict((oc) => oc.doNothing()).execute();
      await audit(tx, d.organization_id, null, { action: 'mail.unsubscribed', entityType: 'delivery', entityId: id });
    });
    return { ok: true };
  }

  app.post('/unsubscribe', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } }, schema: { tags, summary: 'Vom Rundschreiben abmelden (Link aus der E-Mail)', security: [], body: z.object({ token: z.string().max(200) }), response: { 200: z.object({ ok: z.boolean() }) } } }, async (req) => unsubscribe(req.body.token));

  // RFC 8058 one-click: mail programs POST "List-Unsubscribe=One-Click" as a form to the header URL.
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 1024 }, (_req, body, done) => done(null, body));
  app.post('/unsubscribe/:token', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } }, schema: { tags, summary: 'Ein-Klick-Abmeldung (RFC 8058, für Mailprogramme)', security: [], params: z.object({ token: z.string().max(200) }), response: { 200: z.object({ ok: z.boolean() }) } } }, async (req) => unsubscribe(req.params.token));

  app.post('/mail/resume', { config: { agent: { modules: ['settings'] } }, schema: { tags, summary: 'Angehaltenen Versand fortsetzen (nachdem die SMTP-Einstellungen stimmen)', body: z.object({}).optional(), response: { 200: z.object({ ok: z.boolean() }) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'settings', 'write');
    await db.transaction().execute(async (tx) => {
      await tx.updateTable('organization').set({ mail_paused_reason: null }).where('id', '=', actor.organizationId).execute();
      await audit(tx, actor.organizationId, actor, { action: 'mail.resumed', entityType: 'organization', entityId: actor.organizationId });
    });
    return { ok: true };
  });
};


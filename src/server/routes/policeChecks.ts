import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql } from 'kysely';
import { z } from 'zod';
import { addMonthsKeepDay } from '../../shared/dates.ts';
import { activityOf, CHECK_STATUSES, LETTER_TEMPLATE, letterInput, memberPoliceChecks, missingActivity, policeCheck, policeCheckInput, policeCheckRow, policeCheckSettings, policeCheckSettingsInput } from '../../shared/policeChecks.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { emailHash } from '../mail/worker.ts';
import { SYSTEM_TEMPLATES } from '../../shared/mail.ts';
import { createMessage } from './messages.ts';
import { requireActor } from '../auth/session.ts';
import { notFound, Problem } from '../http/problem.ts';
import { applyScope, loadMemberRow, orgToday } from '../members/query.ts';
import { letterOrg, letterPeople, renderLetter } from '../members/policeCheckLetter.ts';
import { checkStatus, policeCheckRows } from '../members/policeChecks.ts';
import { mergeLetters } from '../letters.ts';
import { requireClubWide, requirePermission, scopeOf, type Actor } from '../policy.ts';

const tags = ['proofs'];
const idParam = z.object({ id: z.uuid() });
const invalid = (field: string, message: string) => new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field, message }] });

/** Extended police certificates (§ 72a SGB VIII): only the fact of inspection, never a copy or its content. */
export const policeCheckRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  const validYears = async (organizationId: string) => (await db.selectFrom('organization').select('police_check_valid_years').where('id', '=', organizationId).executeTakeFirstOrThrow()).police_check_valid_years;

  /** Validity and the wording of the confirmation letter; `letterCustom` says whether there is anything to reset. */
  async function settings(organizationId: string) {
    const o = await db.selectFrom('organization').select(['police_check_valid_years', 'police_check_letter_template', 'police_check_letter_activity', 'police_check_letter_signature', 'signature_file_id']).where('id', '=', organizationId).executeTakeFirstOrThrow();
    return { validYears: o.police_check_valid_years, letterTemplate: o.police_check_letter_template ?? LETTER_TEMPLATE, letterCustom: o.police_check_letter_template !== null, letterActivity: o.police_check_letter_activity, letterSignature: o.police_check_letter_signature, signatureStored: o.signature_file_id !== null };
  }

  /** The member in the actor's `proofs` scope. */
  async function memberFor(actor: Actor, id: string, mode: 'read' | 'write') {
    requirePermission(actor, 'proofs', mode);
    return loadMemberRow(db, actor, id, mode, 'proofs');
  }

  async function records(organizationId: string, personId: string) {
    const rows = await db.selectFrom('police_check').selectAll().where('organization_id', '=', organizationId).where('person_id', '=', personId).orderBy('inspected_on', 'desc').orderBy('created_at', 'desc').execute();
    return rows.map((r) => ({ id: r.id, inspectedOn: r.inspected_on, issuedOn: r.issued_on, inspectedBy: r.inspected_by, relevantEntry: r.relevant_entry, validUntil: r.valid_until, note: r.note, createdAt: r.created_at.toISOString() }));
  }

  async function forMember(actor: Actor, personId: string, today: string) {
    const [row] = await policeCheckRows(db, actor.organizationId, today, { scope: null, personId });
    const list = await records(actor.organizationId, personId);
    const org = await db.selectFrom('organization').select('signature_file_id').where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    return { status: row?.status ?? checkStatus(false, null, today), requiredBy: row?.requiredBy ?? [], records: list, validYears: await validYears(actor.organizationId), clubSignature: org.signature_file_id !== null };
  }

  app.get('/police-checks', { schema: { tags, summary: 'Erweiterte Führungszeugnisse (§ 72a SGB VIII): alle, die eines brauchen oder eines vorgelegt haben, mit Status', querystring: z.object({ status: z.enum(CHECK_STATUSES).optional() }), response: { 200: z.array(policeCheckRow) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'proofs', 'read');
    const rows = await policeCheckRows(db, actor.organizationId, await orgToday(db, actor.organizationId), { scope: scopeOf(actor, 'proofs', 'read') });
    return req.query.status ? rows.filter((r) => r.status === req.query.status) : rows;
  });

  app.get('/police-checks/settings', { schema: { tags, summary: 'Gültigkeit eines Führungszeugnisses und Text des Bestätigungsschreibens', response: { 200: policeCheckSettings } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'proofs', 'read');
    return settings(actor.organizationId);
  });

  app.put('/police-checks/settings', { schema: { tags, summary: 'Gültigkeit (gilt für neue Einsichten) und Text des Bestätigungsschreibens ändern; letterTemplate null setzt ihn auf den Standard zurück', body: policeCheckSettingsInput, response: { 200: policeCheckSettings } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'proofs', 'write');
    // The wording is the only field here that replaces every letter's text and has no counterpart when one is
    // written: the activity and the signature can be overridden per letter, the wording cannot. Letters leave the
    // club under its letterhead and with the stored signature, so rewriting them takes the right that guards the
    // signature itself.
    if (req.body.letterTemplate !== undefined) requirePermission(actor, 'settings', 'write');
    await db.transaction().execute(async (tx) => {
      const before = await tx.selectFrom('organization').select(['police_check_valid_years', 'police_check_letter_template', 'police_check_letter_activity', 'police_check_letter_signature']).where('id', '=', actor.organizationId).forUpdate().executeTakeFirstOrThrow();
      // Left out: the wording stays as it is. Explicitly null: back to the default, as with mail templates.
      const template = req.body.letterTemplate === undefined ? before.police_check_letter_template : (req.body.letterTemplate ?? null);
      await tx.updateTable('organization').set({ police_check_valid_years: req.body.validYears, police_check_letter_template: template, police_check_letter_activity: req.body.letterActivity ?? before.police_check_letter_activity, police_check_letter_signature: req.body.letterSignature ?? before.police_check_letter_signature }).where('id', '=', actor.organizationId).execute();
      const diff: Record<string, [unknown, unknown]> = {};
      if (before.police_check_valid_years !== req.body.validYears) diff.validYears = [before.police_check_valid_years, req.body.validYears];
      // The wording can be long; the log keeps only that it changed.
      if (before.police_check_letter_template !== template) diff.letterTemplate = [before.police_check_letter_template === null ? 'Standard' : 'eigener Text', template === null ? 'Standard' : 'eigener Text'];
      if (req.body.letterActivity !== undefined && before.police_check_letter_activity !== req.body.letterActivity) diff.letterActivity = [before.police_check_letter_activity, req.body.letterActivity];
      if (req.body.letterSignature !== undefined && before.police_check_letter_signature !== req.body.letterSignature) diff.letterSignature = [before.police_check_letter_signature, req.body.letterSignature];
      if (Object.keys(diff).length) await audit(tx, actor.organizationId, actor, { action: 'police_check.settings', entityType: 'organization', entityId: actor.organizationId, diff });
    });
    return settings(actor.organizationId);
  });

  app.get('/members/:id/police-checks', { schema: { tags, summary: 'Führungszeugnis-Einsichten eines Mitglieds, Status und welche Gruppen es verlangen', params: idParam, response: { 200: memberPoliceChecks } } }, async (req) => {
    const actor = requireActor(req);
    const { row, today } = await memberFor(actor, req.params.id, 'read');
    return forMember(actor, row.person_id, today);
  });

  app.post('/members/:id/police-checks', { schema: { tags, summary: 'Einsicht in ein erweitertes Führungszeugnis festhalten (nur Datum, Prüfer:in, Eintrag ja/nein, Frist; keine Kopie)', params: idParam, body: policeCheckInput, response: { 201: policeCheck } } }, async (req, reply) => {
    const actor = requireActor(req);
    const { row, today } = await memberFor(actor, req.params.id, 'write');
    const b = req.body;
    if (b.inspectedOn > today) throw invalid('inspectedOn', 'Die Einsicht liegt in der Zukunft.');
    if (b.issuedOn > b.inspectedOn) throw invalid('issuedOn', 'Das Zeugnis kann nicht nach der Einsicht ausgestellt sein.');
    const validUntil = b.validUntil ?? addMonthsKeepDay(b.issuedOn, 12 * (await validYears(actor.organizationId)));
    if (validUntil <= b.issuedOn) throw invalid('validUntil', 'Die nächste Fälligkeit muss nach dem Ausstellungsdatum liegen.');
    const id = await db.transaction().execute(async (tx) => {
      const r = await tx.insertInto('police_check').values({ organization_id: actor.organizationId, person_id: row.person_id, inspected_on: b.inspectedOn, issued_on: b.issuedOn, inspected_by: b.inspectedBy, relevant_entry: b.relevantEntry, valid_until: validUntil, note: b.note || null, created_by: actor.userId }).returning('id').executeTakeFirstOrThrow();
      // Kept off the member's timeline (members-readers must not learn of it) and without the entry or the note.
      await audit(tx, actor.organizationId, actor, { action: 'police_check.recorded', entityType: 'police_check', entityId: r.id, diff: { inspectedOn: [null, b.inspectedOn], validUntil: [null, validUntil] } });
      return r.id;
    });
    reply.status(201);
    return (await records(actor.organizationId, row.person_id)).find((r) => r.id === id)!;
  });

  app.delete('/members/:id/police-checks/:checkId', { schema: { tags, summary: 'Einsicht löschen (etwa nach einem Tippfehler)', params: z.object({ id: z.uuid(), checkId: z.uuid() }) } }, async (req, reply) => {
    const actor = requireActor(req);
    const { row } = await memberFor(actor, req.params.id, 'write');
    await db.transaction().execute(async (tx) => {
      const r = await tx.deleteFrom('police_check').where('id', '=', req.params.checkId).where('person_id', '=', row.person_id).where('organization_id', '=', actor.organizationId).executeTakeFirst();
      if (!Number(r.numDeletedRows)) throw notFound('Einsicht');
      await audit(tx, actor.organizationId, actor, { action: 'police_check.deleted', entityType: 'police_check', entityId: req.params.checkId });
    });
    return reply.status(204).send();
  });

  /**
   * The log says that letters were written and how many, never for whom: everywhere else in this module the
   * audit trail avoids naming a person, so that reading it does not reveal who was asked for a certificate.
   */
  /** No letter names an activity that nobody gave: without a group that asks, the wording has to be typed. */
  const rejectMissingActivity = (people: { name: string; requiredBy: string[] }[], taetigkeit: string) => {
    const missing = missingActivity(people, taetigkeit);
    if (missing.length) throw new Problem(400, 'activity-missing', `Für ${missing.join(', ')} fehlt die Tätigkeit.`, 'Keine Gruppe verlangt hier ein Führungszeugnis. Schreib die Tätigkeit ins Feld „Tätigkeit“.');
  };

  const logLetters = (actor: Actor, count: number, conn: Db = db) =>
    audit(conn, actor.organizationId, actor, { action: 'police_check.letters_printed', entityType: 'organization', entityId: actor.organizationId, diff: { anzahl: [null, count] } });

  app.post('/members/:id/police-checks/letter.pdf', { schema: { tags, summary: 'Bestätigungsschreiben für ein Mitglied: Aufforderung nach § 30a Abs. 2 BZRG und Nachweis für die Gebührenbefreiung', params: idParam, body: letterInput } }, async (req, reply) => {
    const actor = requireActor(req);
    await memberFor(actor, req.params.id, 'write');
    const [org, people] = await Promise.all([letterOrg(db, actor.organizationId, req.body.signature), letterPeople(db, actor.organizationId, [req.params.id])]);
    const person = people[0];
    if (!person) throw notFound('Mitglied');
    const pdf = await renderLetter(org, person, req.body.taetigkeit);
    await logLetters(actor, 1);
    return reply.header('content-type', 'application/pdf').header('content-disposition', `inline; filename="Bestaetigung-Fuehrungszeugnis.pdf"`).header('cache-control', 'private, no-store').send(pdf);
  });

  app.post('/police-checks/letters.pdf', { schema: { tags, summary: 'Bestätigungsschreiben für mehrere Mitglieder in einem PDF, nach Postleitzahl sortiert', body: z.object({
    memberIds: z.array(z.uuid()).min(1).max(500),
    /** Empty: each letter names what that member's groups ask for. Filled: the same wording for all of them. */
    taetigkeit: z.string().trim().max(300).default(''),
    signature: z.boolean().default(true),
  }) } }, async (req, reply) => {
    const actor = requireActor(req);
    for (const id of new Set(req.body.memberIds)) await memberFor(actor, id, 'write'); // scope check per member
    const [org, people] = await Promise.all([letterOrg(db, actor.organizationId, req.body.signature), letterPeople(db, actor.organizationId, [...new Set(req.body.memberIds)])]);
    if (!people.length) throw notFound('Mitglied');
    rejectMissingActivity(people, req.body.taetigkeit);
    const letters = [];
    for (const p of people) letters.push({ pdf: await renderLetter(org, p, req.body.taetigkeit || activityOf(p.requiredBy)), postalCode: p.postalCode ?? '', sortKey: p.name });
    const merged = await mergeLetters(letters);
    await logLetters(actor, letters.length);
    return reply.header('content-type', 'application/pdf').header('content-disposition', `attachment; filename="Bestaetigungen-Fuehrungszeugnis-${org.today}.pdf"`).header('cache-control', 'private, no-store').send(merged);
  });

  app.post('/police-checks/letters/send', { schema: { tags, summary: 'Bestätigungsschreiben per E-Mail verschicken; wer Briefe bevorzugt oder keine Adresse hat, wird zum Drucken gelistet', body: z.object({
    memberIds: z.array(z.uuid()).min(1).max(500),
    taetigkeit: z.string().trim().max(300).default(''),
    signature: z.boolean().default(true),
  }), response: { 201: z.object({
    messageId: z.uuid().nullable(),
    sent: z.number(),
    alreadyQueued: z.number(),
    toPrint: z.array(z.object({ memberId: z.uuid(), name: z.string(), reason: z.string() })),
  }) } } }, async (req, reply) => {
    const actor = requireActor(req);
    for (const id of new Set(req.body.memberIds)) await memberFor(actor, id, 'write');
    requirePermission(actor, 'communication', 'write');
    const ids = [...new Set(req.body.memberIds)];
    const result = await db.transaction().execute(async (tx) => {
      // One mailing at a time per club, with the check for letters still waiting: a double click sends once.
      await sql`select pg_advisory_xact_lock(hashtext(${`police-check-letters:${actor.organizationId}`}))`.execute(tx);
      const people = await letterPeople(tx, actor.organizationId, ids);
      if (!people.length) throw notFound('Mitglied');
      rejectMissingActivity(people, req.body.taetigkeit);
      // Writing to someone is a second thing from handling their certificate: a youth officer may well look
      // after the whole club's police checks and still only be allowed to mail her own groups.
      const today = await orgToday(tx, actor.organizationId);
      const mayMail = new Set((await tx.selectFrom('member').select('id').where('organization_id', '=', actor.organizationId)
        .where('id', 'in', ids).where(applyScope(actor, today, 'write', 'communication')).execute()).map((r) => r.id));
      const waiting = new Set((await tx.selectFrom('delivery').innerJoin('message', 'message.id', 'delivery.message_id').select('delivery.member_id')
        .where('message.organization_id', '=', actor.organizationId).where('message.kind', '=', 'police_check_letters').where('delivery.member_id', 'in', ids).where('delivery.status', 'in', ['queued', 'sending']).execute()).map((d) => d.member_id));
      const suppressed = new Set((await tx.selectFrom('suppression').select('email_hash').where('organization_id', '=', actor.organizationId).where('reason', 'in', ['bounce', 'manual']).execute()).map((x) => x.email_hash));
      const send: { personId: string; memberId: string; email: string }[] = [];
      const toPrint: { memberId: string; name: string; reason: string }[] = [];
      let alreadyQueued = 0;
      for (const p of people) {
        if (waiting.has(p.memberId)) { alreadyQueued++; continue; }
        const reason = !mayMail.has(p.memberId) ? 'außerhalb Deines Bereichs für Kommunikation'
          : p.preferredChannel === 'letter' ? 'bevorzugt Brief'
            : !p.email ? 'keine E-Mail-Adresse'
              : suppressed.has(emailHash(p.email)) ? 'Adresse unzustellbar' : null;
        if (reason) toPrint.push({ memberId: p.memberId, name: p.name, reason });
        else send.push({ personId: p.personId, memberId: p.memberId, email: p.email! });
      }
      let messageId: string | null = null;
      if (send.length) {
        const own = await tx.selectFrom('mail_template').select(['subject', 'body']).where('organization_id', '=', actor.organizationId).where('key', '=', 'police_check_letter').executeTakeFirst();
        const text = own ?? SYSTEM_TEMPLATES.police_check_letter;
        // What the sender typed rides along on the message; the worker builds the sheet from it at send time,
        // so no copy of the letter is kept. See the comment on logLetters for why no name is written down here.
        messageId = await createMessage(tx, actor, { kind: 'police_check_letters', category: 'notice', subject: text.subject, body: text.body, filter: { taetigkeit: req.body.taetigkeit, signature: req.body.signature } }, send);
        await logLetters(actor, send.length, tx);
      }
      return { messageId, sent: send.length, alreadyQueued, toPrint };
    });
    reply.status(201);
    return result;
  });

  app.post('/police-checks/sample-letter.pdf', { schema: { tags, summary: 'Muster-Bestätigungsschreiben (PDF) zum Prüfen von Text, Platzhaltern und Unterschrift — ohne Protokolleintrag', body: z.object({
    letterTemplate: z.string().trim().min(1).max(4000).optional(),
    letterActivity: z.string().trim().max(300).optional(),
    signature: z.boolean().optional(),
  }).default({}) } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'proofs', 'read');
    const saved = await db.selectFrom('organization').select(['police_check_letter_activity', 'police_check_letter_signature']).where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    const org = await letterOrg(db, actor.organizationId, req.body.signature ?? saved.police_check_letter_signature);
    const template = req.body.letterTemplate ?? org.template;
    const taetigkeit = (req.body.letterActivity ?? saved.police_check_letter_activity).trim() || 'Mitarbeit in der Gruppe Jugendtraining';
    const pdf = await renderLetter(
      { ...org, template, watermark: 'MUSTER' },
      {
        personId: '',
        memberId: '',
        name: 'Erika Mustermann',
        birthDate: '1990-05-15',
        address: 'Musterstraße 12, 12345 Musterstadt',
        recipientLines: ['Erika Mustermann', 'Musterstraße 12', '12345 Musterstadt'],
        postalCode: '12345',
        email: null,
        preferredChannel: 'letter',
        requiredBy: ['Jugendtraining'],
      },
      taetigkeit,
    );
    return reply.header('content-type', 'application/pdf').header('content-disposition', 'inline; filename="Muster-Fuehrungszeugnis.pdf"').header('cache-control', 'private, no-store').send(pdf);
  });
};

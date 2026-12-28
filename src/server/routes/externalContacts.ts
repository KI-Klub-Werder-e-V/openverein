import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql, type Selectable } from 'kysely';
import { z } from 'zod';
import { contactDto, contactExtras, contactHistory, contactInput, tagsOf, uniqueTags, type ContactInput } from '../../shared/contacts.ts';
import { patchOf } from '../../shared/patch.ts';
import { audit } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import type { Db, PersonTable } from '../db.ts';
import { assertIfMatch, setETag, versionOf } from '../http/concurrency.ts';
import { forbidden, notFound, Problem } from '../http/problem.ts';
import { contactLevel, scopeOf, seesMoney, type Actor } from '../policy.ts';

const tags = ['contacts'];
const params = z.object({ id: z.uuid() });

export function directory(db: Db, actor: Actor, write = false) {
  const level = contactLevel(actor);
  if (level === 'none' || (write && level !== 'write')) throw forbidden(write ? 'members:write' : 'members:read');
  return db.selectFrom('person').where('person.organization_id', '=', actor.organizationId)
    .where('person.contact_details', 'is not', null).where('person.anonymised_at', 'is', null)
    .where('person.contact_type', '!=', 'member')
    .where(eb => eb.not(eb.exists(eb.selectFrom('member').select('id').whereRef('member.person_id', '=', 'person.id'))));
}

export function activeContacts(db: Db, actor: Actor) {
  return directory(db, actor).where('person.status', '=', 'active')
    .where(sql<boolean>`person.contact_details->>'inactive' is distinct from 'true'`);
}

function dto(p: Selectable<PersonTable>) {
  return contactDto.parse({
    ...p.contact_details, tags: tagsOf(p.contact_type, p.contact_details?.tags), id: p.id, version: versionOf(p.updated_at), type: p.contact_type,
    status: p.status === 'archived' ? 'archived' : p.contact_details?.inactive ? 'inactive' : 'active',
    companyName: p.company_name ?? '', firstName: p.first_name ?? '', lastName: p.last_name ?? '',
    email: p.email ?? '', phone: p.phone ?? '', street: p.street ?? '', postalCode: p.postal_code ?? '',
    city: p.city ?? '', country: p.country, vatId: p.vat_id ?? '', note: p.note ?? '',
  });
}

function values(c: ContactInput) {
  return {
    kind: c.companyName ? 'organisation' as const : 'natural' as const,
    contact_type: c.type, contact_details: { ...contactExtras.parse(c), tags: uniqueTags(tagsOf(c.type, c.tags)), inactive: c.status === 'inactive' },
    status: c.status === 'archived' ? 'archived' as const : 'active' as const,
    company_name: c.companyName || null, first_name: c.firstName || null, last_name: c.lastName || null,
    email: c.email || null, phone: c.phone || null, street: c.street || null, postal_code: c.postalCode || null,
    city: c.city || null, country: c.country, vat_id: c.vatId || null, note: c.note || null,
  };
}

async function insert(tx: Db, actor: Actor, contact: ContactInput) {
  const person = await tx.insertInto('person').values({ organization_id: actor.organizationId, ...values(contact) }).returningAll().executeTakeFirstOrThrow();
  await audit(tx, actor.organizationId, actor, { action: 'contact.created', entityType: 'person', entityId: person.id });
  return dto(person);
}

export const externalContactRoutes: FastifyPluginAsyncZod = async app => {
  const { db } = app;
  app.get('/contacts', { schema: { tags, summary: 'Externe Kontakte', response: { 200: z.array(contactDto) } } }, async req => {
    const rows = await directory(db, requireActor(req)).selectAll().orderBy(sql`coalesce(company_name, last_name)`).orderBy('id').execute();
    return rows.map(dto);
  });

  app.get('/contacts/:id', { schema: { tags, summary: 'Kontakt mit ETag für If-Match', params, response: { 200: contactDto } } }, async (req, reply) => {
    const p = await directory(db, requireActor(req)).selectAll().where('id', '=', req.params.id).executeTakeFirst();
    if (!p) throw notFound('Kontakt');
    setETag(reply, versionOf(p.updated_at));
    return dto(p);
  });

  app.post('/contacts', { schema: { tags, summary: 'Kontakt anlegen', body: contactInput, response: { 201: contactDto } } }, async (req, reply) => {
    const actor = requireActor(req);
    if (contactLevel(actor) !== 'write') throw forbidden('members:write');
    const result = await db.transaction().execute(tx => insert(tx, actor, req.body));
    setETag(reply, result.version);
    reply.status(201);
    return result;
  });

  app.post('/contacts/import', { schema: { tags, summary: 'Kontakte gesammelt anlegen', body: z.array(contactInput).min(1).max(500), response: { 200: z.object({ count: z.number() }) } } }, async req => {
    const actor = requireActor(req);
    if (contactLevel(actor) !== 'write') throw forbidden('members:write');
    await db.transaction().execute(async tx => {
      for (const contact of req.body) await insert(tx, actor, contact);
    });
    return { count: req.body.length };
  });

  app.patch('/contacts/:id', { schema: { tags, summary: 'Kontakt bearbeiten (If-Match erforderlich)', params, body: patchOf(contactInput), response: { 200: contactDto } } }, async (req, reply) => {
    const actor = requireActor(req);
    const result = await db.transaction().execute(async tx => {
      const current = await directory(tx, actor, true).selectAll().where('id', '=', req.params.id).forUpdate().executeTakeFirst();
      if (!current) throw notFound('Kontakt');
      assertIfMatch(req, versionOf(current.updated_at));
      const next = contactInput.safeParse({ ...dto(current), ...req.body });
      if (!next.success) throw new Problem(400, 'validation', 'Bitte prüfe die Kontaktangaben.', next.error.issues[0]?.message);
      const p = await tx.updateTable('person').set({ ...values(next.data), updated_at: new Date() }).where('id', '=', current.id).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'contact.updated', entityType: 'person', entityId: p.id });
      return dto(p);
    });
    setETag(reply, result.version);
    return result;
  });

  app.get('/contacts/:id/history', { schema: { tags, summary: 'Rechnungen und E-Mails zum Kontakt', params, response: { 200: contactHistory } } }, async req => {
    const actor = requireActor(req);
    const { id } = req.params;
    if (!await directory(db, actor).select('id').where('id', '=', id).executeTakeFirst()) throw notFound('Kontakt');
    const invoices = seesMoney(actor, 'invoices') && scopeOf(actor, 'invoices', 'read') === null
      ? await db.selectFrom('invoice').select(['id', 'number', 'issue_date', 'total_cents']).where('organization_id', '=', actor.organizationId)
        .where('recipient_person_id', '=', id).where('number', 'is not', null).orderBy('issue_date', 'desc').execute() : null;
    const messages = scopeOf(actor, 'communication', 'read') === null
      ? await db.selectFrom('delivery').innerJoin('message', 'message.id', 'delivery.message_id')
        .select(['message.id', 'message.subject', 'delivery.status', 'delivery.created_at'])
        .where('delivery.organization_id', '=', actor.organizationId).where('delivery.person_id', '=', id).orderBy('delivery.created_at', 'desc').execute() : null;
    return {
      invoices: invoices?.map(i => ({ id: i.id, number: i.number!, date: i.issue_date!, cents: Number(i.total_cents) })) ?? null,
      messages: messages?.map(m => ({ id: m.id, subject: m.subject, status: m.status, date: m.created_at.toISOString() })) ?? null,
    };
  });
};

import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql, type Selectable } from 'kysely';
import { z } from 'zod';
import { ANNIVERSARY_FILTER, BIRTHDAY_FILTER, parseHonourSelection } from '../../shared/honours.ts';
import { audit } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import type { SavedViewTable } from '../db.ts';
import { notFound, Problem } from '../http/problem.ts';
import { can, requirePermission } from '../policy.ts';

const tags = ['members'];
// Match the whitespace removed by String.trim() in the Zod name schema.
const viewNameWhitespace = '\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff';
const view = z.object({ id: z.uuid(), name: z.string(), params: z.string(), shared: z.boolean(), sharedRoleId: z.uuid().nullable(), sharedRoleName: z.string().nullable(), mine: z.boolean(), createdAt: z.iso.datetime() });
const querystring = z.object({ scope: z.enum(['members', 'honours']).default('members') });
const filters = z.object({ params: z.string().max(2000) });
const conflict = z.object({
  type: z.string(), title: z.string(), status: z.literal(409), detail: z.string().optional(), instance: z.string().optional(),
  existingViewIds: z.array(z.uuid()).optional().describe('IDs der eigenen Ansichten mit demselben Namen im gewählten Bereich.'),
});

function presentView(row: Selectable<SavedViewTable>, roleName: string | null, userId: string): z.infer<typeof view> {
  return {
    id: row.id, name: row.name, params: row.params, shared: !!row.shared_role_id, sharedRoleId: row.shared_role_id,
    sharedRoleName: roleName, mine: row.owner_id === userId, createdAt: row.created_at.toISOString(),
  };
}

function viewParams(raw: string, scope: z.infer<typeof querystring>['scope']) {
  let search = new URLSearchParams(raw);
  if (scope === 'honours') {
    const parsed = parseHonourSelection(search, ANNIVERSARY_FILTER);
    if (!parsed.success) throw new Problem(400, 'validation', 'Wähle Jubiläumsstufen von 10 bis 100 Jahren in Fünferschritten.', undefined, { errors: [{ field: 'params', message: 'Ungültige Jubiläumsstufen.' }] });
    const birthdays = parseHonourSelection(search, BIRTHDAY_FILTER);
    if (!birthdays.success) throw new Problem(400, 'validation', 'Wähle gültige Altersstufen für runde Geburtstage.', undefined, { errors: [{ field: 'params', message: 'Ungültige Altersstufen.' }] });
    search = new URLSearchParams();
    if (birthdays.data) search.set(BIRTHDAY_FILTER, birthdays.data.join(','));
    if (parsed.data) search.set(ANNIVERSARY_FILTER, parsed.data.join(','));
  }
  const params = search.toString();
  if (params.length > 2000) throw new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field: 'params', message: 'Zu viele Filter für eine Ansicht.' }] });
  return params;
}

/**
 * Saved member list and honours views. A view stores URL parameters; the server applies the viewer's own
 * permissions to every list request, so a shared view never shows more than the viewer may see.
 */
export const viewRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  app.get('/member-views', { schema: { tags, summary: 'Gespeicherte Ansichten der Mitgliederliste oder Ehrungen (eigene und mit Deiner Rolle geteilte)', querystring, response: { 200: z.array(view) } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    if (actor.kind !== 'user') return [];
    const roles = actor.grants.map((g) => g.roleId);
    const rows = await db.selectFrom('saved_view').leftJoin('role', 'role.id', 'saved_view.shared_role_id').selectAll('saved_view').select('role.name as role_name').where('saved_view.organization_id', '=', actor.organizationId)
      .where('saved_view.scope', '=', req.query.scope)
      .where((eb) => eb.or([eb('owner_id', '=', actor.id), ...(roles.length ? [eb('shared_role_id', 'in', roles)] : [])]))
      .orderBy('saved_view.name').execute();
    return rows.map((r) => presentView(r, r.role_name, actor.id));
  });

  app.post('/member-views', { schema: { tags, summary: 'Ansicht speichern (privat oder für eine Rolle)', querystring, body: filters.extend({ name: z.string().trim().min(1).max(80), sharedRoleId: z.uuid().nullish() }), response: { 201: view, 409: { content: { 'application/problem+json': { schema: conflict } } } } } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    if (actor.kind !== 'user') throw new Problem(400, 'users-only', 'Ansichten gehören zu Personen, nicht zu API-Schlüsseln.');
    const b = req.body;
    // Sharing with a role is an admin decision.
    let roleName: string | null = null;
    if (b.sharedRoleId) {
      if (!can(actor, 'settings', 'write')) throw new Problem(403, 'forbidden', 'Ansichten teilen dürfen nur Zugänge mit Einstellungsrechten.', undefined, { permission: 'settings:write' });
      const role = await db.selectFrom('role').select('name').where('id', '=', b.sharedRoleId).where('organization_id', '=', actor.organizationId).executeTakeFirst();
      if (!role) throw notFound('Rolle');
      roleName = role.name;
    }
    const scope = req.query.scope;
    const params = viewParams(b.params, scope);
    const r = await db.transaction().execute(async (tx) => {
      // Serialize creates by the same owner, including when there is no matching view to lock yet.
      await tx.selectFrom('app_user').select('id').where('id', '=', actor.id).forUpdate().executeTakeFirstOrThrow();
      const existing = await tx.selectFrom('saved_view').select('id')
        .where('organization_id', '=', actor.organizationId).where('owner_id', '=', actor.id).where('scope', '=', scope)
        .where(sql<string>`lower(btrim(name, ${viewNameWhitespace}))`, '=', sql<string>`lower(${b.name}::text)`).orderBy('created_at').orderBy('id').execute();
      if (existing.length) {
        throw new Problem(409, 'member-view-name-exists', 'Eine Ansicht mit diesem Namen existiert bereits.', undefined, { existingViewIds: existing.map((v) => v.id) });
      }
      const r = await tx.insertInto('saved_view').values({ organization_id: actor.organizationId, owner_id: actor.id, name: b.name, params, scope, shared_role_id: b.sharedRoleId ?? null }).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'member_view.saved', entityType: 'saved_view', entityId: r.id, diff: { name: [null, b.name], shared: [null, !!b.sharedRoleId] } });
      return r;
    });
    reply.status(201);
    return presentView(r, roleName, actor.id);
  });

  app.patch('/member-views/:id', { schema: { tags, summary: 'Filter einer eigenen Ansicht aktualisieren', querystring, params: z.object({ id: z.uuid() }), body: filters.strict(), response: { 200: view } } }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    if (actor.kind !== 'user') throw notFound('Ansicht');
    const { scope } = req.query;
    const params = viewParams(req.body.params, scope);
    return db.transaction().execute(async (tx) => {
      const before = await tx.selectFrom('saved_view').selectAll().where('id', '=', req.params.id)
        .where('organization_id', '=', actor.organizationId).where('scope', '=', scope).where('owner_id', '=', actor.id)
        .forUpdate().executeTakeFirst();
      if (!before) throw notFound('Ansicht');
      if (before.params !== params) {
        await tx.updateTable('saved_view').set({ params }).where('id', '=', before.id).executeTakeFirstOrThrow();
        // A private view can contain personal search terms, so log the action without its filter values.
        await audit(tx, actor.organizationId, actor, { action: 'member_view.updated', entityType: 'saved_view', entityId: before.id });
      }
      const role = before.shared_role_id && await tx.selectFrom('role').select('name').where('id', '=', before.shared_role_id).executeTakeFirst();
      return presentView({ ...before, params }, role ? role.name : null, actor.id);
    });
  });

  app.delete('/member-views/:id', { schema: { tags, summary: 'Ansicht löschen (eigene, oder geteilte mit Einstellungsrechten)', querystring, params: z.object({ id: z.uuid() }), body: z.object({}).optional() } }, async (req, reply) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    const v = await db.selectFrom('saved_view').selectAll().where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).where('scope', '=', req.query.scope).executeTakeFirst();
    if (!v) throw notFound('Ansicht');
    // Someone else's private view does not exist for this user; a shared one goes only with settings rights.
    if (v.owner_id !== actor.id && !v.shared_role_id) throw notFound('Ansicht');
    if (v.owner_id !== actor.id && !can(actor, 'settings', 'write')) throw new Problem(403, 'forbidden', 'Das ist nicht Deine Ansicht.');
    await db.transaction().execute(async (tx) => {
      await tx.deleteFrom('saved_view').where('id', '=', v.id).execute();
      await audit(tx, actor.organizationId, actor, { action: 'member_view.deleted', entityType: 'saved_view', entityId: v.id, diff: { name: [v.name, null] } });
    });
    return reply.status(204).send();
  });
};

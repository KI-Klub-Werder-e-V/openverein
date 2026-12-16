import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ANNIVERSARY_FILTER, anniversaryYearsFilter } from '../../shared/honours.ts';
import { audit } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import { notFound, Problem } from '../http/problem.ts';
import { can, requirePermission } from '../policy.ts';

const tags = ['members'];
const view = z.object({ id: z.uuid(), name: z.string(), params: z.string(), shared: z.boolean(), sharedRoleId: z.uuid().nullable(), sharedRoleName: z.string().nullable(), mine: z.boolean() });
const querystring = z.object({ scope: z.enum(['members', 'honours']).default('members') });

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
    return rows.map((r) => ({ id: r.id, name: r.name, params: r.params, shared: !!r.shared_role_id, sharedRoleId: r.shared_role_id, sharedRoleName: r.role_name, mine: r.owner_id === actor.id }));
  });

  app.post('/member-views', { schema: { tags, summary: 'Ansicht speichern (privat oder für eine Rolle)', querystring, body: z.object({ name: z.string().trim().min(1).max(80), params: z.string().max(2000), sharedRoleId: z.uuid().nullish() }), response: { 201: view } } }, async (req, reply) => {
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
    let search = new URLSearchParams(b.params);
    if (scope === 'honours') {
      const selected = search.get(ANNIVERSARY_FILTER);
      const parsed = anniversaryYearsFilter.optional().safeParse(selected ?? undefined);
      if (!parsed.success) throw new Problem(400, 'validation', 'Wähle Jubiläumsstufen von 10 bis 100 Jahren in Fünferschritten.', undefined, { errors: [{ field: 'params', message: 'Ungültige Jubiläumsstufen.' }] });
      // Only anniversary years belong to an honours view.
      search = new URLSearchParams();
      if (parsed.data) search.set(ANNIVERSARY_FILTER, parsed.data.join(','));
    }
    const params = search.toString();
    if (params.length > 2000) throw new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field: 'params', message: 'Zu viele Filter für eine Ansicht.' }] });
    const r = await db.transaction().execute(async (tx) => {
      const r = await tx.insertInto('saved_view').values({ organization_id: actor.organizationId, owner_id: actor.id, name: b.name, params, scope, shared_role_id: b.sharedRoleId ?? null }).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'member_view.saved', entityType: 'saved_view', entityId: r.id, diff: { name: [null, b.name], shared: [null, !!b.sharedRoleId] } });
      return r;
    });
    reply.status(201);
    return { id: r.id, name: r.name, params: r.params, shared: !!r.shared_role_id, sharedRoleId: r.shared_role_id, sharedRoleName: roleName, mine: true };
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

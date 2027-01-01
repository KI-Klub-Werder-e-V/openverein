import type { z } from 'zod';
import { addDays, formatDate } from '../../shared/dates.ts';
import { PAYMENT_METHOD_LABEL } from '../../shared/fees.ts';
import { displayName, type bulkBody, type bulkResult } from '../../shared/members.ts';
import { checkPeriodBoundary, memberAt, requirePrice } from '../fees/switch.ts';
import { lockFees } from '../fees/lock.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { forbidden, Problem } from '../http/problem.ts';
import { requirePermission, scopeOf, type Actor } from '../policy.ts';
import { orgToday } from './query.ts';

/** Above this many members a bulk action runs as a job. */
export const BULK_INLINE_MAX = 100;

/** The group must exist in the organisation and, for scoped actors, be one of their groups. */
export async function assertGroup(db: Db, actor: Actor, groupId: string) {
  const group = await db.selectFrom('club_group').select(['id', 'archived_at']).where('id', '=', groupId).where('organization_id', '=', actor.organizationId).executeTakeFirst();
  if (!group) throw new Problem(404, 'not-found', 'Gruppe nicht gefunden.');
  if (group.archived_at) throw new Problem(409, 'archived', 'Die Gruppe ist archiviert.');
  const scope = scopeOf(actor, 'members', 'write');
  if (scope !== null && !scope.includes(groupId)) throw forbidden('members:write (Gruppe außerhalb Deines Bereichs)');
}

const DRY_RUN = Symbol('dry run');

/** The module whose write right (and scope) a bulk action needs. */
export const bulkModule = (action: z.infer<typeof bulkBody>['action']) => (action === 'set_payment_method' || action === 'assign_fee' ? 'fees' : 'members');

/**
 * Adds members to or ends their membership in a group, sets their payment method or assigns a fee plan; members outside the actor's
 * scope are skipped with a reason. A dry run goes through the same checks and rolls back.
 */
export async function memberBulk(db: Db, actor: Actor, input: z.infer<typeof bulkBody>, hooks: { before?: (tx: Db) => Promise<void>; after?: (tx: Db, result: z.infer<typeof bulkResult>) => Promise<void> } = {}) {
  const today = await orgToday(db, actor.organizationId);
  const { action, groupId, date: on, paymentMethod, feePlanId } = input;
  const isMain = input.isMain ?? true;
  // A repeated id would change the member twice and count twice.
  const ids = [...new Set(input.ids)];
  const module = bulkModule(action);
  requirePermission(actor, module, 'write');
  const skipped: { id: string; reason: string }[] = [];
  const changes: { id: string; name: string; number: string; before: string; after: string; from: string | null }[] = [];
  let succeeded = 0;
  try {
    await db.transaction().execute(async (tx) => {
      await hooks.before?.(tx);
      let groupName = '';
      if (groupId) {
        await assertGroup(tx, actor, groupId);
        groupName = (await tx.selectFrom('club_group').select('name').where('id', '=', groupId).executeTakeFirstOrThrow()).name;
      }
      if (module === 'fees') await lockFees(tx, actor.organizationId);
      let plan: { id: string; name: string } | undefined;
      if (feePlanId) {
        const p = await tx.selectFrom('fee_plan').select(['id', 'name', 'status', 'household_min_members']).where('id', '=', feePlanId).where('organization_id', '=', actor.organizationId).executeTakeFirst();
        if (!p) throw new Problem(404, 'not-found', 'Beitrag nicht gefunden.');
        if (p.status !== 'active') throw new Problem(409, 'plan-retired', 'Der Beitrag ist stillgelegt.');
        if (p.household_min_members) throw new Problem(409, 'household-tariff', 'Ordne diesen Beitrag dem Haushalt zu.');
        plan = p;
      }
      // Decided inside the transaction, with the memberships that give a scoped actor the right locked: a
      // concurrent removal from the actor's groups either waits for this transaction or is already seen.
      const scope = scopeOf(actor, module, 'write');
      const writable = new Set(
        scope === null
          ? (await tx.selectFrom('member').select('id').where('organization_id', '=', actor.organizationId).where('id', 'in', ids).execute()).map((r) => r.id)
          : scope.length === 0
            ? []
            : (await tx.selectFrom('group_membership').select('member_id').where('organization_id', '=', actor.organizationId).where('member_id', 'in', ids).where('group_id', 'in', scope).where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>=', today)])).forShare().execute()).map((r) => r.member_id),
      );
      const rows = new Map(
        (await tx.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id').select(['member.id', 'member.join_date', 'member.exit_date', 'member.status', 'member.membership_number', 'member.payment_method', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name']).where('member.organization_id', '=', actor.organizationId).where('member.id', 'in', ids).execute()).map((r) => [r.id, r]),
      );
      for (const id of ids) {
        const m = rows.get(id);
        if (!m || !writable.has(id)) {
          skipped.push({ id, reason: 'Nicht in Deinem Bereich oder nicht gefunden.' });
          continue;
        }
        const change = { id, name: displayName({ kind: m.kind, firstName: m.first_name, lastName: m.last_name, companyName: m.company_name }), number: m.membership_number };
        if (action === 'set_payment_method') {
          if (m.payment_method === paymentMethod) {
            skipped.push({ id, reason: 'Hat diese Zahlweise schon.' });
            continue;
          }
          await tx.updateTable('member').set({ payment_method: paymentMethod!, updated_at: new Date() }).where('id', '=', id).execute();
          await audit(tx, actor.organizationId, actor, { action: 'member.payment_method', entityType: 'member', entityId: id, diff: { paymentMethod: [m.payment_method, paymentMethod] } });
          changes.push({ ...change, before: PAYMENT_METHOD_LABEL[m.payment_method], after: PAYMENT_METHOD_LABEL[paymentMethod!], from: m.payment_method });
        } else if (action === 'assign_fee') {
          if (!memberAt(m, on!)) {
            skipped.push({ id, reason: 'Der Beitragsbeginn liegt außerhalb der Mitgliedschaft.' });
            continue;
          }
          // Mirrors the exclusion constraints on fee_assignment for an open-ended range from `on`, so a conflict
          // skips the member instead of aborting the whole run.
          const previousDay = addDays(on!, -1);
          const assignments = await tx.selectFrom('fee_assignment').selectAll().where('member_id', '=', id)
            .where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>=', previousDay)])).execute();
          const overlapping = assignments.filter((a) => a.valid_to !== previousDay);
          if (overlapping.some((a) => a.fee_plan_id === plan!.id)) {
            skipped.push({ id, reason: 'Hat diesen Beitrag zu diesem Datum schon.' });
            continue;
          }
          const main = isMain && overlapping.find((a) => a.is_main);
          if (main) {
            skipped.push({ id, reason: 'Hat zu diesem Datum schon einen Hauptbeitrag.' });
            continue;
          }
          const previous = assignments.filter((a) => a.valid_to === previousDay && a.is_main === isMain && (isMain || a.fee_plan_id === plan!.id));
          try {
            if (previous.length) await requirePrice(tx, plan!.id, on!);
            await checkPeriodBoundary(tx, previous, on!);
          } catch (error) {
            if (!(error instanceof Problem)) throw error;
            skipped.push({ id, reason: error.message });
            continue;
          }
          const a = await tx.insertInto('fee_assignment').values({ organization_id: actor.organizationId, member_id: id, fee_plan_id: plan!.id, is_main: isMain, valid_from: on! }).returning('id').executeTakeFirstOrThrow();
          await audit(tx, actor.organizationId, actor, { action: 'member.fee_assigned', entityType: 'member', entityId: id, diff: { plan: [null, plan!.name], validFrom: [null, on], overrideCents: [null, null] } });
          changes.push({ ...change, before: 'ohne diesen Beitrag', after: `${plan!.name}${isMain ? '' : ' (zusätzlich)'} ab ${formatDate(on)}`, from: a.id });
        } else if (action === 'add_to_group') {
          const overlap = await tx
            .selectFrom('group_membership')
            .select('id')
            .where('member_id', '=', id)
            .where('group_id', '=', groupId!)
            .where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>=', on!)]))
            .executeTakeFirst();
          if (overlap) {
            skipped.push({ id, reason: 'Ist zu diesem Datum schon in der Gruppe.' });
            continue;
          }
          await tx.insertInto('group_membership').values({ organization_id: actor.organizationId, member_id: id, group_id: groupId!, valid_from: on! }).execute();
          await audit(tx, actor.organizationId, actor, { action: 'member.bulk.add_to_group', entityType: 'member', entityId: id, diff: { group: [null, groupName], date: on } });
          changes.push({ ...change, before: `nicht in ${groupName}`, after: `in ${groupName} ab ${formatDate(on)}`, from: null });
        } else {
          const res = await tx
            .updateTable('group_membership')
            .set({ valid_to: on! })
            .where('member_id', '=', id)
            .where('group_id', '=', groupId!)
            .where('valid_to', 'is', null)
            .where('valid_from', '<=', on!)
            .executeTakeFirst();
          if (Number(res.numUpdatedRows) === 0) {
            skipped.push({ id, reason: 'Ist zu diesem Datum nicht in der Gruppe.' });
            continue;
          }
          await audit(tx, actor.organizationId, actor, { action: 'member.bulk.end_group', entityType: 'member', entityId: id, diff: { group: [groupName, null], date: on } });
          changes.push({ ...change, before: `in ${groupName}`, after: `${groupName} endet ${formatDate(on)}`, from: null });
        }
        succeeded++;
      }
      if (input.dryRun) throw DRY_RUN;
      await audit(tx, actor.organizationId, actor, { action: `member.bulk.${action}`, entityType: groupId ? 'club_group' : 'member', entityId: groupId ?? null, diff: { date: on, paymentMethod, feePlan: plan?.name, isMain: plan ? isMain : undefined, ids, succeeded, skipped: skipped.length } });
      await hooks.after?.(tx, { succeeded, skipped, changes });
    });
  } catch (e) {
    if (e !== DRY_RUN) throw e;
  }
  return { succeeded, skipped, changes };
}

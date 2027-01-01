import type { Selectable } from 'kysely';
import { addDays, formatDate, maxDate } from '../../shared/dates.ts';
import type { Db, FeeAssignmentTable, MemberTable } from '../db.ts';
import { Problem } from '../http/problem.ts';
import { nextSwitchDate } from './engine.ts';

type Previous = Selectable<FeeAssignmentTable>;

export function memberAt(member: Pick<Selectable<MemberTable>, 'join_date' | 'exit_date' | 'status'>, date: string) {
  return !['applicant', 'rejected'].includes(member.status) && !!member.join_date && member.join_date <= date && (!member.exit_date || member.exit_date >= date);
}

export async function requirePrice(tx: Db, planId: string, date: string, code = 'fee-price') {
  const price = await tx.selectFrom('fee_plan_version').select('id').where('fee_plan_id', '=', planId).where('valid_from', '<=', date).executeTakeFirst();
  if (!price) throw new Problem(409, code, `Für diesen Beitrag gibt es am ${formatDate(date)} noch keinen Preis.`);
}

export function billedPeriod(last: string) {
  return new Problem(409, 'billed-period', `Bis ${formatDate(last)} ist bereits abgerechnet. Ein Wechsel ist frühestens ab ${formatDate(addDays(last, 1))} möglich.`);
}

/** Called under the fee lock, including for a read-only household preview. */
export async function checkSwitch(tx: Db, old: Previous[], date: string, mainMembers: string[] = []) {
  const ids = old.map((a) => a.id);
  if (!ids.length && !mainMembers.length) return;
  const billed = await tx.selectFrom('assessment').select('period_end')
    .where((eb) => eb.or([
      ...(ids.length ? [eb('assignment_id', 'in', ids)] : []),
      ...(mainMembers.length ? [eb.and([eb('member_id', 'in', mainMembers), eb('charge_slot', '=', 'main')])] : []),
    ]))
    .where('status', '<>', 'cancelled').where('period_end', '>=', date)
    .orderBy('period_end', 'desc').executeTakeFirst();
  if (billed) throw billedPeriod(billed.period_end);

  const replaced = old.filter((a) => a.valid_from === date).map((a) => a.id);
  if (replaced.length) {
    if (await tx.selectFrom('assessment').select('id').where('assignment_id', 'in', replaced).executeTakeFirst()) {
      throw new Problem(409, 'billed-period', 'Die Zuordnung hat bereits Abrechnungshistorie. Wähle einen späteren Stichtag.');
    }
    if (await tx.selectFrom('fee_adjustment').select('id').where('assignment_id', 'in', replaced).executeTakeFirst()) {
      throw new Problem(409, 'fee-adjustment', 'Prüfe zuerst die Pausen und Ermäßigungen der zu ersetzenden Zuordnung.');
    }
  }

  await checkPeriodBoundary(tx, old, date);
}

export async function checkPeriodBoundary(tx: Db, old: Previous[], date: string) {
  const cut = old.filter((a) => a.valid_from < date && a.override_cents !== 0);
  if (!cut.length) return;
  const versions = await tx.selectFrom('fee_plan_version')
    .select(['fee_plan_id', 'valid_from as validFrom', 'interval_months as intervalMonths', 'anchor', 'proration'])
    .where('fee_plan_id', 'in', [...new Set(cut.map((a) => a.fee_plan_id))]).where('valid_from', '<', date).execute();
  for (const a of cut) {
    const origin = maxDate(a.valid_from, a.first_period_start ?? a.valid_from);
    const next = nextSwitchDate(versions.filter((v) => v.fee_plan_id === a.fee_plan_id), origin, date);
    if (next !== date) {
      throw new Problem(409, date.endsWith('-01') ? 'tariff-period' : 'tariff-month',
        `Der Wechsel würde einen Beitragszeitraum teilen. Wähle die nächste Abrechnungsgrenze am ${formatDate(next)}.`);
    }
  }
}

export async function endPrevious(tx: Db, old: Previous, date: string) {
  if (old.valid_from === date) {
    await tx.deleteFrom('fee_assignment').where('id', '=', old.id).execute();
  } else {
    await tx.updateTable('fee_assignment').set({ valid_to: addDays(date, -1) }).where('id', '=', old.id).execute();
  }
}

/** Check both neighbours after an insert or correction, before committing the transaction. */
export async function checkNeighbours(tx: Db, a: Previous, replacing = false) {
  const slot = tx.selectFrom('fee_assignment').where('member_id', '=', a.member_id).where('is_main', '=', a.is_main);
  const same = a.is_main ? slot : slot.where('fee_plan_id', '=', a.fee_plan_id);
  const before = addDays(a.valid_from, -1);
  const after = a.valid_to && addDays(a.valid_to, 1);
  const neighbours = await same.selectAll().where((eb) => eb.or([
    eb('valid_to', '=', before),
    ...(after ? [eb('valid_from', '=', after)] : []),
  ])).execute();
  const previous = neighbours.filter((r) => r.valid_to === before);
  // A standalone assignment may precede the first price. A switch needs a price on its effective date.
  if (replacing || previous.length) await requirePrice(tx, a.fee_plan_id, a.valid_from);
  await checkPeriodBoundary(tx, previous, a.valid_from);
  if (after && neighbours.some((r) => r.valid_from === after)) await checkPeriodBoundary(tx, [a], after);
}

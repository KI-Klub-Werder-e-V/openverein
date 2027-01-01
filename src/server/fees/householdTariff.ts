import { addDays } from '../../shared/dates.ts';
import type { TariffPreview } from '../../shared/households.ts';
import { nameOf } from '../../shared/members.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { checkPeriodBoundary, checkSwitch, endPrevious, memberAt, requirePrice } from './switch.ts';
import { notFound, Problem } from '../http/problem.ts';
import type { Actor } from '../policy.ts';

/** Caller holds the club's fee lock. Dates are inclusive; old main fees end on the preceding day. */
export async function changeHouseholdTariff(tx: Db, actor: Actor, householdId: string, planId: string | null, validFrom: string, previewOnly = false): Promise<TariffPreview | undefined> {
  const org = actor.organizationId;
  const house = await tx.selectFrom('household').selectAll().where('id', '=', householdId).where('organization_id', '=', org).forUpdate().executeTakeFirst();
  if (!house) throw notFound('Haushalt');
  const members = await tx.selectFrom('member').select(['id', 'person_id', 'join_date', 'exit_date', 'status']).where('organization_id', '=', org)
    .where('household_id', '=', house.id).orderBy('id').forUpdate().execute();
  const active = members.filter((m) => memberAt(m, validFrom));
  const payer = active.find((m) => m.person_id === house.payer_person_id);
  const plan = planId ? await tx.selectFrom('fee_plan').selectAll().where('organization_id', '=', org).where('id', '=', planId).where('status', '=', 'active').executeTakeFirst() : null;
  if (planId && !plan?.household_min_members) throw new Problem(409, 'household-plan', 'Wähle einen aktiven Haushaltstarif.');
  if (plan?.household_min_members) {
    if (!payer) throw new Problem(409, 'household-payer', 'Die zahlende Person muss am Stichtag Mitglied im Haushalt sein.');
    if (active.length < plan.household_min_members) throw new Problem(409, 'household-size', `Am Stichtag müssen mindestens ${plan.household_min_members} Mitglieder im Haushalt sein.`);
    if (plan.household_max_members !== null && active.length > plan.household_max_members) {
      throw new Problem(409, 'household-size', `Am Stichtag dürfen höchstens ${plan.household_max_members} Mitglieder im Haushalt sein.`);
    }
    await requirePrice(tx, plan.id, validFrom, 'household-price');
  }

  const affected = await tx.selectFrom('fee_assignment').selectAll()
    .where('organization_id', '=', org).where('is_main', '=', true)
    .where((eb) => eb.or([
      eb('tariff_household_id', '=', house.id),
      ...(plan && active.length ? [eb('member_id', 'in', active.map((m) => m.id))] : []),
    ]))
    .where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>=', validFrom)]))
    .orderBy('id').forUpdate().execute();

  if (affected.some((a) => a.valid_from > validFrom || (a.tariff_household_id && a.tariff_household_id !== house.id))) {
    throw new Problem(409, 'scheduled-fee', 'Es gibt bereits eine andere geplante Beitragszuordnung.', 'Prüfe die Hauptbeiträge und wähle einen passenden Wechseltermin.');
  }
  await checkSwitch(tx, affected, validFrom, plan ? active.map((m) => m.id) : []);

  if (plan && active.length) {
    const ended = await tx.selectFrom('fee_assignment').selectAll().where('member_id', 'in', active.map((m) => m.id))
      .where('is_main', '=', true).where('valid_to', '=', addDays(validFrom, -1)).execute();
    await checkPeriodBoundary(tx, ended, validFrom);
  }

  if (previewOnly) {
    const people = await tx.selectFrom('member as m').innerJoin('person as p', 'p.id', 'm.person_id')
      .select(['m.id', 'p.kind', 'p.first_name', 'p.last_name', 'p.company_name']).where('m.household_id', '=', house.id).execute();
    const names = new Map(people.map((p) => [p.id, nameOf(p)]));
    const planIds = [...new Set(affected.map((r) => r.fee_plan_id))];
    const plans = new Map((planIds.length ? await tx.selectFrom('fee_plan').select(['id', 'name']).where('id', 'in', planIds).execute() : []).map((p) => [p.id, p.name]));
    return {
      validFrom, planName: plan?.name ?? null, payerName: payer ? names.get(payer.id) ?? null : null, memberCount: active.length,
      ending: affected.map((r) => ({ memberName: names.get(r.member_id) ?? 'Ehemaliges Haushaltsmitglied', planName: plans.get(r.fee_plan_id) ?? 'Beitrag', validFrom: r.valid_from })),
    };
  }
  for (const old of affected) await endPrevious(tx, old, validFrom);

  if (plan && payer) {
    await tx.insertInto('fee_assignment').values(active.map((member) => ({
      organization_id: org,
      member_id: member.id,
      fee_plan_id: plan.id,
      tariff_household_id: house.id,
      is_main: true,
      valid_from: validFrom,
      valid_to: member.exit_date,
      first_period_start: null,
      override_cents: member.id === payer.id ? null : 0,
      override_reason: member.id === payer.id ? null : 'Im Haushaltstarif enthalten',
    }))).execute();
  }
  await audit(tx, org, actor, { action: 'household.tariff_changed', entityType: 'household', entityId: house.id, diff: {
    previousAssignments: [affected.map((a) => ({ id: a.id, planId: a.fee_plan_id, memberId: a.member_id, from: a.valid_from, to: a.valid_to })), null],
    tariff: [affected.find((a) => a.tariff_household_id)?.fee_plan_id ?? null, planId],
    validFrom: [null, validFrom], members: [null, active.map((member) => member.id)],
  } });
}

/** Eligibility is checked again for each generated period, including catch-up and future periods. */
export async function checkHouseholdTariffEligibility(tx: Db, org: string, previews: import('../../shared/fees.ts').PreviewMember[]) {
  const ids = [...new Set(previews.flatMap((m) => m.lines.map((l) => l.assignmentId)))];
  if (!ids.length) return;
  const tariffs = await tx.selectFrom('fee_assignment as a')
    .innerJoin('fee_plan as p', 'p.id', 'a.fee_plan_id')
    .innerJoin('household as h', 'h.id', 'a.tariff_household_id')
    .select(['a.id', 'a.tariff_household_id', 'a.fee_plan_id', 'h.payer_person_id', 'p.household_min_members', 'p.household_max_members'])
    .where('a.organization_id', '=', org).where('a.id', 'in', ids).execute();
  if (!tariffs.length) return;
  const roster = await tx.selectFrom('fee_assignment as a').innerJoin('member as m', 'm.id', 'a.member_id')
    .select(['a.tariff_household_id', 'a.fee_plan_id', 'a.valid_from', 'a.valid_to', 'a.override_cents', 'm.household_id', 'm.person_id', 'm.join_date', 'm.exit_date'])
    .where('a.organization_id', '=', org).where('a.tariff_household_id', 'in', [...new Set(tariffs.map((a) => a.tariff_household_id!))])
    .where('m.status', 'not in', ['applicant', 'rejected']).execute();
  const byId = new Map(tariffs.map((a) => [a.id, a]));
  const byHouse = Map.groupBy(roster, (m) => m.tariff_household_id);
  for (const m of previews) {
    const skipped: string[] = [];
    m.lines = m.lines.filter((line) => {
      const t = byId.get(line.assignmentId);
      if (!t) return true;
      const eligible = (byHouse.get(t.tariff_household_id) ?? []).filter((r) =>
        r.household_id === t.tariff_household_id && r.fee_plan_id === t.fee_plan_id && r.join_date && r.join_date <= line.periodStart &&
        (!r.exit_date || r.exit_date >= line.periodStart) && r.valid_from <= line.periodStart && (!r.valid_to || r.valid_to >= line.periodStart));
      if (eligible.length >= t.household_min_members! && (t.household_max_members === null || eligible.length <= t.household_max_members) && eligible.some((r) => r.person_id === t.payer_person_id && r.override_cents === null)) return true;
      skipped.push(line.key);
      m.skipped.push({ slot: line.slot, periodStart: line.periodStart, periodEnd: line.periodEnd, reason: 'Haushaltstarif prüfen: Mitgliederzahl oder zahlende Person passt nicht.' });
      return false;
    });
    if (skipped.length) {
      m.hash += ':' + skipped.join(',');
      m.totalCents = m.lines.reduce((sum, line) => sum + line.amountCents, 0);
      m.warnings.push('Haushaltstarif prüfen: Mitgliederzahl oder zahlende Person passt nicht.');
      m.warningCodes.push('other');
    }
  }
}

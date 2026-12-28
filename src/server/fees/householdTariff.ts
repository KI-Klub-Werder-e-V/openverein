import type { TariffPreview } from '../../shared/households.ts';
import { nameOf } from '../../shared/members.ts';
import { addDays } from '../../shared/dates.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { periodContaining } from './engine.ts';
import { notFound, Problem } from '../http/problem.ts';
import type { Actor } from '../policy.ts';

/** Caller holds the club's fee lock. Dates are inclusive; old main fees end on the preceding day. */
export async function changeHouseholdTariff(tx: Db, actor: Actor, householdId: string, planId: string | null, validFrom: string, today: string, previewOnly = false): Promise<TariffPreview | undefined> {
  const org = actor.organizationId;
  if (validFrom < today) throw new Problem(409, 'tariff-date', 'Der Tarifwechsel darf nicht in der Vergangenheit liegen.');
  const house = await tx.selectFrom('household').selectAll().where('id', '=', householdId).where('organization_id', '=', org).forUpdate().executeTakeFirst();
  if (!house) throw notFound('Haushalt');
  const members = await tx.selectFrom('member').select(['id', 'person_id', 'join_date', 'exit_date', 'status']).where('organization_id', '=', org)
    .where('household_id', '=', house.id).orderBy('id').forUpdate().execute();
  const active = members.filter((m) => !['applicant', 'rejected'].includes(m.status) && m.join_date && m.join_date <= validFrom && (!m.exit_date || m.exit_date >= validFrom));
  const payer = active.find((m) => m.person_id === house.payer_person_id);
  const plan = planId ? await tx.selectFrom('fee_plan').selectAll().where('organization_id', '=', org).where('id', '=', planId).where('status', '=', 'active').executeTakeFirst() : null;
  if (planId && !plan?.household_min_members) throw new Problem(409, 'household-plan', 'Wähle einen aktiven Haushaltstarif.');
  if (plan?.household_min_members) {
    if (!payer) throw new Problem(409, 'household-payer', 'Die zahlende Person muss am Stichtag Mitglied im Haushalt sein.');
    if (active.length < plan.household_min_members) throw new Problem(409, 'household-size', `Am Stichtag müssen mindestens ${plan.household_min_members} Mitglieder im Haushalt sein.`);
    if (plan.household_max_members !== null && active.length > plan.household_max_members) {
      throw new Problem(409, 'household-size', `Am Stichtag dürfen höchstens ${plan.household_max_members} Mitglieder im Haushalt sein.`);
    }
    const price = await tx.selectFrom('fee_plan_version').select('id').where('fee_plan_id', '=', plan.id).where('valid_from', '<=', validFrom).executeTakeFirst();
    if (!price) throw new Problem(409, 'household-price', 'Für den Haushaltstarif gibt es zum Stichtag noch keinen Preis.');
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
  const affectedMembers = [...new Set([...active.map((m) => m.id), ...affected.map((a) => a.member_id)])];
  if (affectedMembers.length) {
    const billed = await tx.selectFrom('assessment').select('period_end').where('member_id', 'in', affectedMembers)
      .where('charge_slot', '=', 'main').where('status', '<>', 'cancelled').where('period_end', '>=', validFrom)
      .orderBy('period_end', 'desc').executeTakeFirst();
    if (billed) throw new Problem(409, 'billed-period', `Hauptbeiträge sind schon bis ${billed.period_end} abgerechnet.`, 'Wähle einen späteren Stichtag.');
  }
  if (!validFrom.endsWith('-01') && affected.some((a) => a.valid_from < validFrom && a.override_cents !== 0)) {
    throw new Problem(409, 'tariff-month', 'Wähle für den Wechsel den ersten Tag eines Monats.', 'So wird beim Wechsel kein Monat doppelt berechnet.');
  }

  const cut = affected.filter((a) => a.valid_from < validFrom && a.override_cents !== 0);
  if (cut.length) {
    const versions = await tx.selectFrom('fee_plan_version').select(['fee_plan_id', 'interval_months', 'anchor', 'proration'])
      .where('fee_plan_id', 'in', [...new Set(cut.map((a) => a.fee_plan_id))]).where('valid_from', '<', validFrom)
      .orderBy('valid_from', 'desc').execute();
    for (const a of cut) {
      const current = versions.find((v) => v.fee_plan_id === a.fee_plan_id);
      if (!current?.interval_months || current.proration !== 'none') continue;
      const origin = a.first_period_start && a.first_period_start > a.valid_from ? a.first_period_start : a.valid_from;
      if (origin > validFrom) continue;
      const [start] = periodContaining(validFrom, current.interval_months, current.anchor, origin);
      if (start !== validFrom) {
        throw new Problem(409, 'tariff-period', 'Ein bisheriger Beitrag wird ohne anteilige Berechnung abgerechnet.', 'Wähle den Beginn des nächsten Beitragszeitraums.');
      }
    }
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
  for (const old of affected) {
    if (old.valid_from === validFrom) {
      if (await tx.selectFrom('assessment').select('id').where('assignment_id', '=', old.id).executeTakeFirst()) {
        throw new Problem(409, 'billed-period', 'Die Zuordnung hat bereits Abrechnungshistorie. Wähle einen späteren Stichtag.');
      }
      await tx.deleteFrom('fee_assignment').where('id', '=', old.id).execute();
    } else {
      await tx.updateTable('fee_assignment').set({ valid_to: addDays(validFrom, -1) }).where('id', '=', old.id).execute();
    }
  }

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

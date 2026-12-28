import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { sql } from 'kysely';
import { z } from 'zod';
import { household, householdInput, householdNameMaxLength, householdRuleInput, householdSuggestion, tariffChange, tariffPreview } from '../../shared/households.ts';
import { audit } from '../audit.ts';
import { requireActor } from '../auth/session.ts';
import type { Db } from '../db.ts';
import { changeHouseholdTariff } from '../fees/householdTariff.ts';
import { ruleLabel } from '../fees/household.ts';
import { notFound, Problem } from '../http/problem.ts';
import { orgToday } from '../members/query.ts';
import { lockFees } from '../fees/lock.ts';
import { can, ibanActor, requireClubWide, restrictedFields, scopeOf, seesIban, type Actor } from '../policy.ts';
import { patchOf } from '../../shared/patch.ts';
import { nameOf } from '../../shared/members.ts';

const tags = ['members'];
const idParam = z.object({ id: z.uuid() });
/** „Mustermann, Max“ und „Max Mustermann“ sind derselbe Kontoinhaber: Wortmengen vergleichen, nicht Zeichenketten. */
const sameName = (a: string, b: string) => {
  const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean));
  const [x, y] = [words(a), words(b)];
  return x.size > 0 && x.size === y.size && [...x].every((w) => y.has(w));
};

export const householdRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  /**
   * Was die Vorschläge zeigen, ist die IBAN in anderer Form: Schon die Treffer verraten, wer von wessen
   * Konto zahlt. Deshalb dieselbe Hürde wie für die IBAN in der Mitgliederliste (`seesIban`) — SEPA lesen,
   * IBAN nicht gesperrt, zweiter Faktor eingerichtet, auch wenn die Rolle ihn nicht verlangt (#164).
   * Vereinsweit, denn die Gruppen halten sich an keine Gruppenzuordnung: `restrictedFields` allein genügt
   * nicht, weil es je Person zusammenfasst und eine einzige Rolle ohne Sperre die Sperre der anderen aufhebt.
   */
  function requireSuggestionSight(actor: Actor) {
    requireClubWide(actor, 'members', 'read');
    requireClubWide(actor, 'sepa', 'read');
    if (!seesIban(actor) || scopeOf(ibanActor(actor), 'sepa', 'read') !== null) {
      throw new Problem(403, 'forbidden', 'Die Haushalts-Vorschläge brauchen Einblick in die IBAN.', 'Sie gruppieren nach Bankverbindung. Nötig sind SEPA-Leserecht für den ganzen Verein ohne gesperrte IBAN und ein eingerichteter zweiter Faktor.', { permission: 'fields' });
    }
  }

  async function dto(actor: Actor, ids?: string[]) {
    const today = await orgToday(db, actor.organizationId);
    const hideBirth = restrictedFields(actor).has('birth_date');
    let q = db.selectFrom('household').innerJoin('person', 'person.id', 'household.payer_person_id').select(['household.id', 'household.name', 'household.payer_person_id', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name']).where('household.organization_id', '=', actor.organizationId);
    if (ids) q = q.where('household.id', 'in', ids);
    const rows = await q.orderBy('household.name').execute();
    if (!rows.length) return [];
    const members = await db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id').select(['member.id', 'member.household_id', 'member.membership_number', 'member.status', 'person.id as person_id', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'person.birth_date']).where('member.household_id', 'in', rows.map((r) => r.id)).orderBy('member.membership_number').execute();
    const rules = await db.selectFrom('household_rule').selectAll().where('household_id', 'in', rows.map((r) => r.id)).orderBy('valid_from').execute();
    const tariffs = can(actor, 'fees', 'read') && scopeOf(actor, 'fees', 'read') === null
      ? await db.selectFrom('fee_assignment as a').innerJoin('fee_plan as p', 'p.id', 'a.fee_plan_id')
        .select(['a.id', 'a.tariff_household_id', 'p.name', 'a.valid_from', 'a.valid_to'])
        .where('a.tariff_household_id', 'in', rows.map((r) => r.id)).where('a.override_cents', 'is', null)
        .orderBy('a.valid_from').execute() : null;
    return rows.map((h) => {
      const own = rules.filter((r) => r.household_id === h.id).map((r) => ({ id: r.id, validFrom: r.valid_from, kind: r.kind, fromNth: r.from_nth, percentBp: r.percent_bp, capCents: r.cap_cents === null ? null : Number(r.cap_cents), label: ruleLabel({ kind: r.kind, fromNth: r.from_nth, percentBp: r.percent_bp, capCents: r.cap_cents === null ? null : Number(r.cap_cents) }) }));
      const current = [...own].reverse().find((r) => r.validFrom <= today) ?? null;
      return {
        id: h.id,
        name: h.name,
        payerPersonId: h.payer_person_id,
        payerName: nameOf(h),
        members: members.filter((m) => m.household_id === h.id).map((m) => ({ memberId: m.id, personId: m.person_id, name: nameOf(m), membershipNumber: m.membership_number, status: m.status, birthDate: hideBirth ? null : m.birth_date })),
        rules: own,
        currentRule: current?.label ?? 'Kein Familienrabatt',
        ...(tariffs ? { tariffs: tariffs.filter((a) => a.tariff_household_id === h.id).map((a) => ({ id: a.id, name: a.name, validFrom: a.valid_from, validTo: a.valid_to })) } : {}),
      };
    });
  }

  /** Members must belong to the club and not to another household. */
  async function assertMembers(tx: Db, actor: Actor, memberIds: string[], householdId: string | null) {
    if (!memberIds.length) return;
    const rows = await tx.selectFrom('member').select(['id', 'household_id', 'membership_number']).where('organization_id', '=', actor.organizationId).where('id', 'in', memberIds).forUpdate().execute();
    if (rows.length !== new Set(memberIds).size) throw new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field: 'memberIds', message: 'Mitglied nicht gefunden.' }] });
    const elsewhere = rows.filter((r) => r.household_id && r.household_id !== householdId);
    if (elsewhere.length) throw new Problem(409, 'other-household', `Schon in einem anderen Haushalt: Nr. ${elsewhere.map((r) => r.membership_number).join(', ')}.`, 'Nimm die Mitglieder dort zuerst heraus.');
  }

  app.get('/households', { schema: { tags, summary: 'Haushalte mit zahlender Person, Mitgliedern und Familienrabatt', response: { 200: z.array(household) } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'read');
    return dto(actor);
  });

  app.post('/households', { schema: { tags, summary: 'Haushalt anlegen (bestimmt, wer die Beiträge zahlt: braucht auch Beitragsrechte)', body: householdInput, response: { 201: household } } }, async (req, reply) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    requireClubWide(actor, 'fees', 'write');
    const b = req.body;
    const id = await db.transaction().execute(async (tx) => {
      // Household changes alter fee inputs: never while a fee run is being posted.
      await lockFees(tx, actor.organizationId);
      if (!(await tx.selectFrom('person').select('id').where('id', '=', b.payerPersonId).where('organization_id', '=', actor.organizationId).where('anonymised_at', 'is', null).executeTakeFirst())) throw new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field: 'payerPersonId', message: 'Zahlende Person nicht gefunden.' }] });
      await assertMembers(tx, actor, b.memberIds, null);
      const h = await tx.insertInto('household').values({ organization_id: actor.organizationId, name: b.name, payer_person_id: b.payerPersonId }).returning('id').executeTakeFirstOrThrow();
      if (b.memberIds.length) await tx.updateTable('member').set({ household_id: h.id, updated_at: new Date() }).where('id', 'in', b.memberIds).execute();
      await audit(tx, actor.organizationId, actor, { action: 'household.created', entityType: 'household', entityId: h.id, diff: { name: [null, b.name], members: [null, b.memberIds.length] } });
      return h.id;
    });
    reply.status(201);
    return (await dto(actor, [id]))[0]!;
  });

  app.patch('/households/:id', { schema: { tags, summary: 'Haushalt ändern: Name, zahlende Person, Mitglieder (die zahlende Person geht nur mit Nachfolge)', params: idParam, body: patchOf(householdInput), response: { 200: household } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    const b = req.body;
    // Payer and members decide who is billed and who gets the discount.
    if (b.payerPersonId || b.memberIds) requireClubWide(actor, 'fees', 'write');
    await db.transaction().execute(async (tx) => {
      // Household changes alter fee inputs: never while a fee run is being posted.
      await lockFees(tx, actor.organizationId);
      const h = await tx.selectFrom('household').selectAll().where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).forUpdate().executeTakeFirst();
      if (!h) throw notFound('Haushalt');
      const payer = b.payerPersonId ?? h.payer_person_id;
      if (b.payerPersonId && !(await tx.selectFrom('person').select('id').where('id', '=', b.payerPersonId).where('organization_id', '=', actor.organizationId).where('anonymised_at', 'is', null).executeTakeFirst())) throw new Problem(400, 'validation', 'Die Eingaben sind nicht gültig.', undefined, { errors: [{ field: 'payerPersonId', message: 'Zahlende Person nicht gefunden.' }] });
      const current = await tx.selectFrom('member').select(['id', 'person_id']).where('household_id', '=', h.id).execute();
      if ((payer !== h.payer_person_id || b.memberIds && (b.memberIds.length !== current.length || current.some((m) => !b.memberIds!.includes(m.id))))) {
        const today = await orgToday(tx, actor.organizationId);
        const tariff = await tx.selectFrom('fee_assignment').select('id').where('tariff_household_id', '=', h.id)
          .where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>=', today)])).executeTakeFirst();
        if (tariff) throw new Problem(409, 'active-household-tariff', 'Beende zuerst den Haushaltstarif.', 'Während eines laufenden oder geplanten Tarifs ändern sich die Zuordnungen gemeinsam.');
      }
      if (b.memberIds) {
        await assertMembers(tx, actor, b.memberIds, h.id);
        const removed = current.filter((m) => !b.memberIds!.includes(m.id));
        // The payer's own membership leaves only together with a new payer.
        if (removed.some((m) => m.person_id === payer)) throw new Problem(409, 'payer-removed', 'Die zahlende Person verlässt den Haushalt.', 'Wähle zuerst eine andere zahlende Person.');
        if (removed.length) await tx.updateTable('member').set({ household_id: null, updated_at: new Date() }).where('id', 'in', removed.map((m) => m.id)).execute();
        if (b.memberIds.length) await tx.updateTable('member').set({ household_id: h.id, updated_at: new Date() }).where('id', 'in', b.memberIds).execute();
      }
      await tx.updateTable('household').set({ ...(b.name ? { name: b.name } : {}), payer_person_id: payer, updated_at: new Date() }).where('id', '=', h.id).execute();
      await audit(tx, actor.organizationId, actor, { action: 'household.updated', entityType: 'household', entityId: h.id, diff: { name: [h.name, b.name ?? h.name], payer: [h.payer_person_id, payer], members: [current.map((m) => m.id), b.memberIds ?? current.map((m) => m.id)] } });
    });
    return (await dto(actor, [req.params.id]))[0]!;
  });

  app.post('/households/:id/tariff/preview', { schema: { tags, summary: 'Tarifwechsel prüfen und betroffene Hauptbeiträge anzeigen', params: idParam, body: tariffChange, response: { 200: tariffPreview } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    requireClubWide(actor, 'fees', 'write');
    const today = await orgToday(db, actor.organizationId);
    return db.transaction().execute(async (tx) => {
      await lockFees(tx, actor.organizationId);
      return (await changeHouseholdTariff(tx, actor, req.params.id, req.body.feePlanId, req.body.validFrom, today, true))!;
    });
  });

  app.put('/households/:id/tariff', { schema: { tags, summary: 'Haushaltstarif ab einem Stichtag zuordnen oder beenden', params: idParam, body: tariffChange, response: { 200: household } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    requireClubWide(actor, 'fees', 'write');
    const today = await orgToday(db, actor.organizationId);
    await db.transaction().execute(async (tx) => {
      await lockFees(tx, actor.organizationId);
      await changeHouseholdTariff(tx, actor, req.params.id, req.body.feePlanId, req.body.validFrom, today);
    });
    return (await dto(actor, [req.params.id]))[0]!;
  });

  app.post('/households/:id/rules', { schema: { tags, summary: 'Familienrabatt ab einem Datum festlegen (gilt bis zur nächsten Regel)', params: idParam, body: householdRuleInput, response: { 200: household } } }, async (req) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    requireClubWide(actor, 'fees', 'write');
    const b = req.body;
    await db.transaction().execute(async (tx) => {
      // Household changes alter fee inputs: never while a fee run is being posted.
      await lockFees(tx, actor.organizationId);
      const h = await tx.selectFrom('household').select('id').where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).forUpdate().executeTakeFirst();
      if (!h) throw notFound('Haushalt');
      const prior = await tx.selectFrom('household_rule').selectAll().where('household_id', '=', h.id).where('valid_from', '=', b.validFrom).executeTakeFirst();
      await tx
        .insertInto('household_rule')
        .values({ household_id: h.id, valid_from: b.validFrom, kind: b.kind, from_nth: b.fromNth ?? null, percent_bp: b.percentBp ?? null, cap_cents: b.capCents ?? null })
        .onConflict((oc) => oc.columns(['household_id', 'valid_from']).doUpdateSet({ kind: b.kind, from_nth: b.fromNth ?? null, percent_bp: b.percentBp ?? null, cap_cents: b.capCents ?? null }))
        .execute();
      await audit(tx, actor.organizationId, actor, { action: 'household.rule', entityType: 'household', entityId: h.id, diff: { validFrom: [prior?.valid_from ?? null, b.validFrom], kind: [prior?.kind ?? null, b.kind], fromNth: [prior?.from_nth ?? null, b.fromNth ?? null], percentBp: [prior?.percent_bp ?? null, b.percentBp ?? null], capCents: [prior?.cap_cents ?? null, b.capCents ?? null] } });
    });
    return (await dto(actor, [req.params.id]))[0]!;
  });

  app.delete('/households/:id', { schema: { tags, summary: 'Haushalt auflösen (die Mitglieder bleiben, werden wieder einzeln abgerechnet)', params: idParam, body: z.object({}).optional() } }, async (req, reply) => {
    const actor = requireActor(req);
    requireClubWide(actor, 'members', 'write');
    requireClubWide(actor, 'fees', 'write');
    await db.transaction().execute(async (tx) => {
      // Household changes alter fee inputs: never while a fee run is being posted.
      await lockFees(tx, actor.organizationId);
      const h = await tx.selectFrom('household').select(['id', 'name']).where('id', '=', req.params.id).where('organization_id', '=', actor.organizationId).forUpdate().executeTakeFirst();
      if (!h) throw notFound('Haushalt');
      if (await tx.selectFrom('fee_assignment').select('id').where('tariff_household_id', '=', h.id).executeTakeFirst()) {
        throw new Problem(409, 'household-history', 'Dieser Haushalt hat eine Tarifhistorie und kann nicht aufgelöst werden.');
      }
      await tx.updateTable('member').set({ household_id: null, updated_at: new Date() }).where('household_id', '=', h.id).execute();
      await tx.deleteFrom('household').where('id', '=', h.id).execute();
      await audit(tx, actor.organizationId, actor, { action: 'household.deleted', entityType: 'household', entityId: h.id, diff: { name: [h.name, null] } });
    });
    return reply.status(204).send();
  });

  app.get('/households/suggestions', { schema: { tags, summary: 'Mögliche Haushalte: Mitglieder, die per Lastschrift von demselben Konto zahlen — als neuer Haushalt oder als Nachtrag zu einem bestehenden', response: { 200: z.array(householdSuggestion) } } }, async (req) => {
    const actor = requireActor(req);
    requireSuggestionSight(actor);
    // Anonymisierte Personen können hier nicht auftauchen: die Anonymisierung ersetzt den
    // iban_hash durch Zufall (gdpr/service.ts), ein geteilter Hash ist danach unmöglich.
    // Vorgeschlagen werden nur aktive Mitgliedschaften, wie bei der Dublettensuche.
    const groups = await db
      .selectFrom('sepa_mandate')
      .innerJoin('member', (j) => j.onRef('member.person_id', '=', 'sepa_mandate.person_id').onRef('member.organization_id', '=', 'sepa_mandate.organization_id'))
      .select(({ fn, ref }) => ['sepa_mandate.iban_hash', fn.agg<string[]>('array_agg', [sql`${ref('member.id')} order by ${ref('member.id')}`]).as('member_ids')])
      .where('sepa_mandate.organization_id', '=', actor.organizationId)
      .where('sepa_mandate.status', '=', 'active')
      .where('member.status', '=', 'active')
      .groupBy('sepa_mandate.iban_hash')
      // Ein Haushalt fasst höchstens 30 Mitglieder (householdInput); ein größeres Konto ist ein Sammelzahler.
      .having((eb) => eb.between(eb.fn.count('member.id').distinct(), 2, 30))
      .execute();
    if (!groups.length) return [];
    const dismissed = new Set((await db.selectFrom('household_suggestion_dismissal').select('member_ids').where('organization_id', '=', actor.organizationId).execute()).map((d) => d.member_ids.join(',')));
    const live = groups.filter((g) => !dismissed.has(g.member_ids.join(',')));
    if (!live.length) return [];
    const rows = await db
      .selectFrom('member')
      .innerJoin('person', 'person.id', 'member.person_id')
      .innerJoin('sepa_mandate', (j) => j.onRef('sepa_mandate.person_id', '=', 'member.person_id').onRef('sepa_mandate.organization_id', '=', 'member.organization_id').on('sepa_mandate.status', '=', 'active'))
      .select(['member.id', 'member.household_id', 'member.membership_number', 'person.id as person_id', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name', 'sepa_mandate.iban_hash', 'sepa_mandate.iban_last4', 'sepa_mandate.account_holder'])
      .where('member.organization_id', '=', actor.organizationId)
      .where('member.id', 'in', live.flatMap((g) => g.member_ids))
      .execute();
    const byId = new Map(rows.map((r) => [r.id, r]));
    /**
     * Ein Konto, auf das schon ein Haushalt lautet, bekommt die fehlenden Mitglieder nachgetragen statt
     * einen zweiten Haushalt daneben. Lauten die Mitglieder eines Kontos auf zwei verschiedene Haushalte,
     * ist nicht zu entscheiden, wohin die Übrigen gehören: dann schweigt der Vorschlag lieber.
     */
    const found = live.flatMap((g) => {
      const own = g.member_ids.flatMap((id) => byId.get(id) ?? []);
      const houses = [...new Set(own.map((m) => m.household_id).filter((h) => h !== null))];
      const nachzutragen = own.filter((m) => m.household_id === null);
      return houses.length > 1 || !nachzutragen.length ? [] : [{ g, own, householdId: houses[0] ?? null }];
    });
    if (!found.length) return [];
    const houses = found.map((f) => f.householdId).filter((h) => h !== null);
    const names = new Map((houses.length ? await db.selectFrom('household').select(['id', 'name']).where('organization_id', '=', actor.organizationId).where('id', 'in', houses).execute() : []).map((h) => [h.id, h.name]));
    // Zum Nachtragen braucht die Oberfläche den vollen Mitgliederstand des Haushalts: Geändert wird er
    // mit der ganzen Liste, und darin können Mitglieder ohne Mandat stehen, die hier nicht auftauchen.
    const houseMembers = houses.length ? await db.selectFrom('member').select(['id', 'household_id']).where('organization_id', '=', actor.organizationId).where('household_id', 'in', houses).execute() : [];
    return found.map(({ g, own, householdId }) => {
      // Auf dasselbe Konto können Mandate mit verschieden getippten Inhabern lauten
      // („Mara Konto“, „M. Konto“). Wer zur Gruppe gehört, gewinnt; sonst der häufigste
      // Wortlaut, und bei Gleichstand der alphabetisch erste — nur nicht der zufällig erste.
      const holders = own.map((m) => m.account_holder);
      const holder = holders.find((h) => own.some((m) => sameName(nameOf(m), h)))
        ?? [...new Set(holders)].sort((a, b) => holders.filter((h) => h === b).length - holders.filter((h) => h === a).length || a.localeCompare(b, 'de'))[0]
        ?? '';
      const surnames = own.map((m) => m.kind === 'natural' ? m.last_name?.trim().normalize('NFC') : null);
      const surname = surnames[0];
      const familyName = `Familie ${surname}`;
      const commonSurname = surname && surnames.every((s) => s?.toLocaleLowerCase('de') === surname.toLocaleLowerCase('de'));
      return {
        suggestedName: commonSurname && familyName.length <= householdNameMaxLength ? familyName : 'Haushalt',
        memberIds: g.member_ids,
        accountHolder: holder,
        ibanLast4: own[0]?.iban_last4 ?? '',
        household: householdId === null ? null : { id: householdId, name: names.get(householdId) ?? '', memberIds: houseMembers.filter((m) => m.household_id === householdId).map((m) => m.id) },
        members: own.map((m) => ({
          memberId: m.id,
          personId: m.person_id,
          name: nameOf(m),
          membershipNumber: m.membership_number,
          // Compared loosely: holders are typed by hand, so „Max Mustermann“ and „Mustermann, Max“ are the same person.
          isAccountHolder: sameName(nameOf(m), holder),
          inHousehold: m.household_id !== null,
        })),
      };
    });
  });

  app.post('/households/suggestions/dismiss', { schema: { tags, summary: 'Vorschlag ablehnen: „kein gemeinsamer Haushalt“', body: z.object({ memberIds: z.array(z.uuid()).min(2).max(50) }) } }, async (req, reply) => {
    const actor = requireActor(req);
    // Wer die Vorschläge nicht sehen darf, soll sie auch nicht wegräumen können.
    requireSuggestionSight(actor);
    requireClubWide(actor, 'members', 'write');
    const ids = [...new Set(req.body.memberIds)].sort();
    if (ids.length < 2) throw new Problem(400, 'validation', 'Mindestens zwei verschiedene Mitglieder angeben.');
    await db.transaction().execute(async (tx) => {
      const found = await tx.selectFrom('member').select('id').where('organization_id', '=', actor.organizationId).where('id', 'in', ids).execute();
      if (found.length !== ids.length) throw notFound('Mitglied');
      await tx.insertInto('household_suggestion_dismissal').values({ organization_id: actor.organizationId, member_ids: ids, dismissed_by: actor.userId }).onConflict((oc) => oc.doNothing()).execute();
      await audit(tx, actor.organizationId, actor, { action: 'household.suggestion_dismissed', entityType: 'member', entityId: ids[0], diff: { members: [null, ids.join(', ')] } });
    });
    return reply.status(204).send();
  });
};

import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { fiscalYear } from '../../shared/ledger.ts';
import { todayIn } from '../../shared/dates.ts';
import { anniversaryMinimumAge } from '../../shared/organization.ts';
import { anniversaryStart, anniversaryYearsFilter, birthdayAgesFilter, birthdayMilestone, isHonouredAnniversary, isRoundBirthday, sameDay } from '../../shared/honours.ts';
import { sql } from 'kysely';
import { z } from 'zod';
import { requireActor } from '../auth/session.ts';
import { csvCell } from '../../shared/csv.ts';
import { displayName } from '../../shared/members.ts';
import { applyScope, loadMemberRow, orgToday } from '../members/query.ts';
import { audit } from '../audit.ts';
import { blsvWorkbook, type BlsvMember } from '../exports/blsv.ts';
import { forbidden, notFound } from '../http/problem.ts';
import { can, level, requireClubWide, requirePermission, restrictedFields, scopeOf, type Actor } from '../policy.ts';
import { PAYMENT_METHODS } from '../../shared/fees.ts';
import { currentReduction, currentVersion, feeDueToday, reducedCents } from '../fees/liability.ts';
import { dashboardFinance, dashboardMembership, dashboardTodos } from '../../shared/dashboard.ts';

/** Age brackets of the DOSB/LSB census; the age is the year of the census minus the year of birth. */
export const CENSUS_BRACKETS = [
  { label: 'bis 6', from: 0, to: 6 },
  { label: '7–14', from: 7, to: 14 },
  { label: '15–18', from: 15, to: 18 },
  { label: '19–26', from: 19, to: 26 },
  { label: '27–40', from: 27, to: 40 },
  { label: '41–60', from: 41, to: 60 },
  { label: 'über 60', from: 61, to: 200 },
] as const;
const GENDERS = ['female', 'male', 'diverse', 'unknown'] as const;
const counts = z.record(z.string(), z.record(z.enum(GENDERS), z.number()));
const row = z.object({ groupId: z.uuid().nullable(), name: z.string(), counts, noBirthDate: z.number(), total: z.number() });

export const reportRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app;

  function censusFrom(actor: Actor, date: string, divisionsOnly: boolean) {
    // Club-wide figures: a division lead would see a partial total and report it as the club's.
    requireClubWide(actor, 'members', 'read');
    // Age brackets and gender per division: in a small division a cell names one person's hidden data.
    const hidden = restrictedFields(actor);
    for (const f of ['birth_date', 'gender']) if (hidden.has(f)) throw forbidden(`members.field.${f}`);
    return sql`
      from member m
      join person p on p.id = m.person_id and p.organization_id = m.organization_id
      left join group_membership gm on gm.member_id = m.id and gm.valid_from <= ${date}::date and (gm.valid_to is null or gm.valid_to >= ${date}::date)
      left join club_group g on g.id = gm.group_id and g.organization_id = m.organization_id
        ${divisionsOnly ? sql`and g.kind = 'division'` : sql``}
      where m.organization_id = ${actor.organizationId} and p.kind = 'natural'
        and m.join_date <= ${date}::date and (m.exit_date is null or m.exit_date >= ${date}::date)`;
  }

  async function census(actor: Actor, year: number) {
    const date = `${year}-01-01`;
    // Members on the census date (by join and exit date, not today's status); one row per member and division.
    const members = await sql<{ id: string; gender: string | null; birth_year: number | null; group_id: string | null; group_name: string | null }>`
      select m.id, p.gender, extract(year from p.birth_date)::int as birth_year, g.id as group_id, g.name as group_name
      ${censusFrom(actor, date, true)}`.execute(db);
    const tally = (rows: typeof members.rows) => {
      const c = Object.fromEntries(CENSUS_BRACKETS.map((b) => [b.label, Object.fromEntries(GENDERS.map((g) => [g, 0]))])) as Record<string, Record<(typeof GENDERS)[number], number>>;
      let noBirthDate = 0;
      for (const r of rows) {
        if (r.birth_year === null) { noBirthDate++; continue; }
        const age = year - r.birth_year;
        const b = CENSUS_BRACKETS.find((x) => age >= x.from && age <= x.to) ?? CENSUS_BRACKETS[0];
        c[b.label]![(r.gender ?? 'unknown') as (typeof GENDERS)[number]]++;
      }
      return { counts: c, noBirthDate, total: rows.length };
    };
    const once = [...new Map(members.rows.map((r) => [r.id, r])).values()];
    const divisions = new Map<string, { name: string; rows: typeof members.rows }>();
    for (const r of members.rows) {
      if (!r.group_id) continue;
      const d = divisions.get(r.group_id) ?? { name: r.group_name!, rows: [] };
      if (!d.rows.some((x) => x.id === r.id)) d.rows.push(r);
      divisions.set(r.group_id, d);
    }
    const rows = [
      { groupId: null, name: 'Verein gesamt', ...tally(once) },
      ...[...divisions.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, 'de')).map(([id, d]) => ({ groupId: id, name: d.name, ...tally(d.rows) })),
    ];
    return { year, date, brackets: CENSUS_BRACKETS.map((b) => b.label), rows };
  }

  const query = z.object({ year: z.coerce.number().int().min(2000).max(2100) });
  app.get('/reports/census', {
    schema: {
      tags: ['members'],
      summary: 'Bestandserhebung für Landessportbund/DOSB: Mitglieder am 1. Januar nach Altersgruppe und Geschlecht, gesamt und je Abteilung',
      querystring: query,
      response: { 200: z.object({ year: z.number(), date: z.string(), brackets: z.array(z.string()), rows: z.array(row) }) },
    },
  }, async (req) => census(requireActor(req), req.query.year));

  app.get('/reports/census.csv', { schema: { tags: ['members'], summary: 'Bestandserhebung als CSV (Semikolon, UTF-8)', querystring: query } }, async (req, reply) => {
    const { year, rows } = await census(requireActor(req), req.query.year);
    const head = ['Bereich', ...CENSUS_BRACKETS.flatMap((b) => [`${b.label} w`, `${b.label} m`, `${b.label} d`, `${b.label} ohne Angabe`]), 'ohne Geburtsdatum', 'gesamt'];
    const lines = rows.map((r) => [r.name, ...CENSUS_BRACKETS.flatMap((b) => GENDERS.map((g) => r.counts[b.label]![g])), r.noBirthDate, r.total].map(csvCell).join(';'));
    return reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="Bestandserhebung-${year}.csv"`).send('﻿' + [head.map(csvCell).join(';'), ...lines].join('\r\n') + '\r\n');
  });

  app.get('/reports/census/blsv.xlsx', {
    schema: { tags: ['members'], summary: 'BLSV-Bestandsmeldung zum 1. Januar als Excel-Datei', querystring: query },
  }, async (req, reply) => {
    const actor = requireActor(req);
    const { year } = req.query;
    reply.header('cache-control', 'no-store');
    const { rows } = await sql<BlsvMember>`
      select m.membership_number, p.last_name, p.first_name, p.gender, p.birth_date,
        string_agg(distinct g.blsv_sport, ',' order by g.blsv_sport) as sports
      ${censusFrom(actor, `${year}-01-01`, false)}
        -- Anonymised people have no name or birth date left to report, and nobody can add them.
        and p.anonymised_at is null
      group by m.id, p.id
      order by p.last_name, p.first_name, m.membership_number`.execute(db);
    const file = blsvWorkbook(rows, year);
    await audit(db, actor.organizationId, actor, { action: 'member.export', entityType: 'member', diff: { format: 'blsv.xlsx', year, rows: rows.length } });
    return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename="BLSV-${year}.xlsx"`).send(file);
  });

  const honour = z.object({ memberId: z.uuid(), name: z.string(), date: z.string(), years: z.number() });
  const awarded = z.object({ id: z.uuid(), memberId: z.uuid(), name: z.string(), title: z.string(), awardedOn: z.string(), decision: z.string().nullable() });
  app.get('/reports/honours', {
    schema: {
      tags: ['members'],
      summary: 'Ehrungen eines Jahres: Vereinsjubiläen (ab 10 Jahre, alle 5 Jahre) und runde Geburtstage der aktuellen Mitglieder',
      querystring: query.extend({
        birthdayAges: birthdayAgesFilter.optional().describe('Runde Altersstufen, durch Kommas getrennt. 100 steht für alle Geburtstage ab 100.'),
        anniversaryYears: anniversaryYearsFilter.optional().describe('Jubiläumsstufen von 10 bis 100 in Fünferschritten, durch Kommas getrennt.'),
      }),
      response: { 200: z.object({
        anniversaryMinimumAge,
        anniversaryWarnings: z.array(z.object({ memberId: z.uuid(), name: z.string(), reason: z.string() })),
        anniversaries: z.array(honour).nullable(),
        birthdays: z.array(honour).nullable(),
        awarded: z.array(awarded),
      }) },
    },
  }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    const org = await db.selectFrom('organization').select(['time_zone', 'anniversary_minimum_age'])
      .where('id', '=', actor.organizationId).executeTakeFirstOrThrow();
    const today = todayIn(org.time_zone);
    const minimumAge = org.anniversary_minimum_age;
    const { year, anniversaryYears, birthdayAges } = req.query;
    const base = db.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id')
      .select(['member.id', 'member.join_date', 'member.exit_date', 'person.birth_date', 'person.kind', 'person.first_name', 'person.last_name', 'person.company_name'])
      .where('member.organization_id', '=', actor.organizationId)
      .where('member.status', 'in', ['active', 'future', 'resigned', 'former'])
      .where(applyScope(actor, today, 'read'));
    const rows = await base.execute();
    const nameOf = (r: (typeof rows)[number]) => displayName({ kind: r.kind, firstName: r.first_name, lastName: r.last_name, companyName: r.company_name });
    // Honoured is who is a member on the day itself, not who is one today.
    const memberOn = (r: (typeof rows)[number], date: string) => !!r.join_date && r.join_date <= date && (!r.exit_date || r.exit_date >= date);
    const hideBirthDate = restrictedFields(actor).has('birth_date');
    // An adjusted anniversary date and milestone can reveal the full birth date.
    const anniversaryWarnings: { memberId: string; name: string; reason: string }[] = [];
    const anniversaries = hideBirthDate && minimumAge !== null ? null : rows.flatMap((r) => {
      if ((r.exit_date && r.exit_date < `${year}-01-01`) || (r.join_date && r.join_date > `${year}-12-31`)) return [];
      const result = anniversaryStart(r.join_date, r.birth_date, minimumAge);
      if (result.error !== undefined) {
        if (minimumAge !== null) anniversaryWarnings.push({ memberId: r.id, name: nameOf(r), reason: result.error });
        return [];
      }
      const years = year - Number(result.start.slice(0, 4));
      if (!isHonouredAnniversary(years) || (anniversaryYears && !anniversaryYears.includes(years))) return [];
      const date = sameDay(result.start, year);
      return memberOn(r, date) ? [{ memberId: r.id, name: nameOf(r), date, years }] : [];
    }).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'de'));
    const birthdays = hideBirthDate
      ? null
      : rows
          .filter((r) => r.birth_date && r.kind === 'natural')
          .map((r) => ({ r, memberId: r.id, name: nameOf(r), date: sameDay(r.birth_date!, year), years: year - Number(r.birth_date!.slice(0, 4)) }))
          .filter((h) => !birthdayAges || birthdayAges.includes(birthdayMilestone(h.years)))
          .filter((h) => isRoundBirthday(h.years) && memberOn(h.r, h.date))
          .map(({ r: _r, ...h }) => h)
          .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'de'));
    // Honours awarded in that year, for the members this user may see.
    const visible = new Map(rows.map((r) => [r.id, nameOf(r)]));
    const given = await db.selectFrom('honour').selectAll().where('organization_id', '=', actor.organizationId).where('awarded_on', '>=', `${year}-01-01`).where('awarded_on', '<=', `${year}-12-31`).orderBy('awarded_on').execute();
    const awardedList = given.filter((h) => visible.has(h.member_id)).map((h) => ({ id: h.id, memberId: h.member_id, name: visible.get(h.member_id)!, title: h.title, awardedOn: h.awarded_on, decision: h.decision }));
    return { anniversaryMinimumAge: minimumAge, anniversaryWarnings, anniversaries, birthdays, awarded: awardedList };
  });

  app.post('/members/:id/honours', { schema: { tags: ['members'], summary: 'Verliehene Ehrung eintragen (z. B. Ehrennadel), mit Datum und Beschluss', params: z.object({ id: z.uuid() }), body: z.object({ title: z.string().trim().min(1, 'Pflichtfeld.').max(200), awardedOn: z.iso.date(), decision: z.string().trim().max(500).nullish() }), response: { 201: awarded } } }, async (req, reply) => {
    const actor = requireActor(req);
    const { row } = await loadMemberRow(db, actor, req.params.id, 'write');
    const h = await db.transaction().execute(async (tx) => {
      const h = await tx.insertInto('honour').values({ organization_id: actor.organizationId, member_id: row.id, title: req.body.title, awarded_on: req.body.awardedOn, decision: req.body.decision ?? null, created_by: actor.userId }).returningAll().executeTakeFirstOrThrow();
      await audit(tx, actor.organizationId, actor, { action: 'member.honoured', entityType: 'member', entityId: row.id, diff: { honour: [null, `${h.title} (${h.awarded_on})`] } });
      return h;
    });
    reply.status(201);
    return { id: h.id, memberId: row.id, name: displayName({ kind: row.kind, firstName: row.first_name, lastName: row.last_name, companyName: row.company_name }), title: h.title, awardedOn: h.awarded_on, decision: h.decision };
  });

  app.delete('/members/:id/honours/:honourId', { schema: { tags: ['members'], summary: 'Eingetragene Ehrung entfernen (Tippfehler)', params: z.object({ id: z.uuid(), honourId: z.uuid() }) } }, async (req, reply) => {
    const actor = requireActor(req);
    const { row } = await loadMemberRow(db, actor, req.params.id, 'write');
    await db.transaction().execute(async (tx) => {
      const h = await tx.deleteFrom('honour').where('id', '=', req.params.honourId).where('member_id', '=', row.id).returningAll().executeTakeFirst();
      if (!h) throw notFound('Ehrung');
      await audit(tx, actor.organizationId, actor, { action: 'member.honour_removed', entityType: 'member', entityId: row.id, diff: { honour: [`${h.title} (${h.awarded_on})`, null] } });
    });
    return reply.status(204).send();
  });

  // ---------- Übersichts-Kennzahlen (Dashboard) ----------

  /** Raw-SQL predicate limiting `member` to the actor's read scope (division leads see their division). */
  function scopedMembers(actor: Actor, today: string) {
    const scope = scopeOf(actor, 'members', 'read');
    return scope === null
      ? sql`true`
      : sql`exists (select 1 from group_membership gm where gm.member_id = member.id and gm.group_id = any(${scope}::uuid[])
          and gm.valid_from <= ${today}::date and (gm.valid_to is null or gm.valid_to >= ${today}::date - interval '12 months'))`;
  }

  /**
   * Wer heute Mitglied ist: beigetreten, nicht ausgetreten, kein Antrag. Alle Abschnitte der Übersicht zählen
   * dieselbe Menge — sonst stehen auf einem Schirm vier Zahlen, die alle „Mitglieder" heißen und sich
   * unterscheiden. Gekündigte gehören dazu: sie sind Mitglied bis zum Austrittsdatum und zahlen weiter.
   */
  const memberToday = (today: string) => sql<boolean>`member.status not in ('applicant', 'rejected')
    and member.join_date <= ${today}::date and (member.exit_date is null or member.exit_date >= ${today}::date)`;

  const GENDER_KEYS = ['female', 'male', 'diverse', 'unknown'] as const;
  const ageOn = (birth: string, on: string) => {
    const by = Number(birth.slice(0, 4));
    const y = Number(on.slice(0, 4)) - by;
    return on.slice(5) >= birth.slice(5) ? y : y - 1;
  };
  const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);

  app.get('/reports/dashboard/membership', {
    schema: {
      tags: ['system'],
      summary: 'Übersicht: Mitgliederentwicklung, Alters- und Abteilungsstruktur (im Sicht-Scope)',
      querystring: z.object({ months: z.coerce.number().int().min(1).max(60).default(24) }),
      response: { 200: dashboardMembership },
    },
  }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    const today = await orgToday(db, actor.organizationId);
    const months = req.query.months;
    const rows = await db
      .selectFrom('member')
      .innerJoin('person', 'person.id', 'member.person_id')
      .select(['member.join_date', 'member.exit_date', 'member.status', 'person.birth_date', 'person.gender'])
      .where('member.organization_id', '=', actor.organizationId)
      .where(applyScope(actor, today, 'read'))
      .execute();

    const snapshot = { active: 0, future: 0, applicants: 0, resigned: 0 };
    for (const r of rows) {
      if (r.status === 'active') snapshot.active++;
      else if (r.status === 'future') snapshot.future++;
      else if (r.status === 'applicant') snapshot.applicants++;
      else if (r.status === 'resigned') snapshot.resigned++;
    }

    // 24-month trend from join/exit dates; `active` is who was a member at month end.
    const trend: { month: string; joined: number; left: number; active: number }[] = [];
    const [cy, cm] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(cy, cm - i, 1));
      const [y, m] = [d.getUTCFullYear(), d.getUTCMonth()];
      const start = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const end = i === 0 ? today : lastDay(y, m);
      let joined = 0, left = 0, active = 0;
      for (const r of rows) {
        if (r.join_date && r.join_date >= start && r.join_date <= end) joined++;
        if (r.exit_date && r.exit_date >= start && r.exit_date <= end) left++;
        if (r.join_date && r.join_date <= end && (!r.exit_date || r.exit_date >= end)) active++;
      }
      trend.push({ month: `${y}-${String(m + 1).padStart(2, '0')}`, joined, left, active });
    }

    // Dieselbe Menge wie `memberToday` im SQL, nur hier in JS: beigetreten, nicht ausgetreten, kein Antrag.
    const activeRows = rows.filter(
      (r) => r.status !== 'applicant' && r.status !== 'rejected' && !!r.join_date && r.join_date <= today && (!r.exit_date || r.exit_date >= today),
    );
    const hidden = restrictedFields(actor);
    let age = null as z.infer<typeof dashboardMembership>['age'];
    if (!hidden.has('birth_date')) {
      const groups = CENSUS_BRACKETS.map((b) => ({ label: b.label, count: 0 }));
      let sum = 0, withDate = 0, noBirthDate = 0;
      for (const r of activeRows) {
        if (!r.birth_date) { noBirthDate++; continue; }
        const a = ageOn(r.birth_date, today);
        const b = CENSUS_BRACKETS.findIndex((x) => a >= x.from && a <= x.to);
        groups[b < 0 ? 0 : b]!.count++;
        sum += a; withDate++;
      }
      age = { groups, averageYears: withDate ? Math.round((sum / withDate) * 10) / 10 : null, noBirthDate };
    }
    let genders = null as z.infer<typeof dashboardMembership>['genders'];
    if (!hidden.has('gender')) {
      const g = { female: 0, male: 0, diverse: 0, unknown: 0 };
      // Der rohe Wert entscheidet: `r.gender ?? 'unknown'` zu prüfen und dann doch `r.gender` zu zählen, ließ
      // Mitglieder ohne Angabe in einer Eigenschaft `null` verschwinden, und `unknown` blieb 0.
      for (const r of activeRows) {
        const key = GENDER_KEYS.includes(r.gender as never) ? (r.gender as (typeof GENDER_KEYS)[number]) : 'unknown';
        g[key]++;
      }
      genders = g;
    }

    const div = await db
      .selectFrom('member')
      .innerJoin('group_membership as gm', (j) => j.onRef('gm.member_id', '=', 'member.id').on('gm.valid_from', '<=', today).on((eb) => eb.or([eb('gm.valid_to', 'is', null), eb('gm.valid_to', '>=', today)])))
      .innerJoin('club_group as g', (j) => j.onRef('g.id', '=', 'gm.group_id').on('g.kind', '=', 'division').on('g.archived_at', 'is', null))
      .select(['g.id as groupId', 'g.name', (eb) => eb.fn.count<number>('member.id').distinct().as('count')])
      .where('member.organization_id', '=', actor.organizationId)
      .where(() => memberToday(today))
      .where(applyScope(actor, today, 'read'))
      .groupBy(['g.id', 'g.name'])
      .orderBy('g.name')
      .execute();
    const inDivision = await db
      .selectFrom('member')
      .select((eb) => eb.fn.count<number>('member.id').as('n'))
      .where('member.organization_id', '=', actor.organizationId)
      .where(() => memberToday(today))
      .where(applyScope(actor, today, 'read'))
      .where((eb) => eb.exists(eb.selectFrom('group_membership as gm').innerJoin('club_group as g', 'g.id', 'gm.group_id').select('gm.id').whereRef('gm.member_id', '=', 'member.id').where('gm.valid_from', '<=', today).where((e) => e.or([e('gm.valid_to', 'is', null), e('gm.valid_to', '>=', today)])).where('g.kind', '=', 'division').where('g.archived_at', 'is', null)))
      .executeTakeFirst();
    const divisions: z.infer<typeof dashboardMembership>['divisions'] = div.map((d) => ({ groupId: d.groupId as string | null, name: d.name, count: Number(d.count) }));
    // Gegen dieselbe Menge rechnen wie die Abteilungszahlen; `snapshot.active` zählt nur den Status und ließ
    // „ohne Abteilung" um die Gekündigten danebenliegen.
    const none = activeRows.length - Number(inDivision?.n ?? 0);
    if (none > 0) divisions.push({ groupId: null, name: 'ohne Abteilung', count: none });

    return { asOf: today, months, snapshot, trend, age, genders, divisions };
  });

  app.get('/reports/dashboard/finance', {
    schema: {
      tags: ['system'],
      summary: 'Übersicht: Beitrags-Soll, Beitragspflicht, Außenstände, Zahlart, Spenden, EÜR-Kurzblick (nur mit Beitragsrecht)',
      response: { 200: dashboardFinance },
    },
  }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'fees', 'read');
    const today = await orgToday(db, actor.organizationId);
    // Zwei Perioden, mit Absicht: Spenden zählen im Kalenderjahr, weil der Spender im Veranlagungszeitraum abzieht
    // und eine Sammelbestätigung für ein Kalenderjahr gilt. Das Ergebnis folgt dem Wirtschaftsjahr, wie Kassenbericht
    // und EÜR; wer von April bis März rechnet, sähe sonst neun Monate der falschen Periode.
    const startMonth = (await db.selectFrom('ledger_setting').select('fiscal_year_start_month').where('organization_id', '=', actor.organizationId).executeTakeFirst())?.fiscal_year_start_month ?? 1;
    const fy = fiscalYear(today, startMonth);
    const year = Number(today.slice(0, 4));
    const scoped = scopedMembers(actor, today);

    // Fee target (annualised, after a running reduction) over members who can be billed; the liability counts use
    // the same predicate as the member list's Beitragspflicht filter, so both numbers agree (see fees/liability.ts).
    const fee = await sql<{ target: number; liable: number; free: number }>`
      select
        coalesce(sum(coalesce(f.annual, 0)), 0)::bigint as target,
        count(*) filter (where ${memberToday(today)} and ${feeDueToday(today)})::int as liable,
        count(*) filter (where ${memberToday(today)} and not ${feeDueToday(today)})::int as free
      from member join person on person.id = member.person_id
      left join lateral (
        select round(${reducedCents(today)} * 12.0 / nullif(v.interval_months, 0)) as annual
        from fee_assignment fa ${currentVersion(today)} ${currentReduction(today)}
        where fa.member_id = member.id and fa.is_main
          and fa.valid_from <= ${today}::date and (fa.valid_to is null or fa.valid_to >= ${today}::date)
        limit 1
      ) f on true
      where member.organization_id = ${actor.organizationId} and ${scoped} and ${memberToday(today)}`.execute(db);

    const mix = await sql<{ method: string; n: number }>`
      select member.payment_method as method, count(*)::int as n
      from member where member.organization_id = ${actor.organizationId} and ${scoped} and ${memberToday(today)}
      group by member.payment_method`.execute(db);
    const byMethod = new Map(mix.rows.map((r) => [r.method, r.n]));
    const paymentMix = PAYMENT_METHODS.map((m) => ({ method: m, count: byMethod.get(m) ?? 0 })).filter((x) => x.count > 0);

    let receivables = null as z.infer<typeof dashboardFinance>['receivables'];
    if (can(actor, 'invoices', 'read')) {
      const r = await sql<{ open: number; members: number }>`
        select coalesce(sum(i.total_cents - i.paid_cents), 0)::bigint as open, count(distinct member.id)::int as members
        from member join person on person.id = member.person_id
        join invoice i on (i.member_id = member.id or i.recipient_person_id = person.id)
        where member.organization_id = ${actor.organizationId} and ${scoped}
          and i.status in ('open', 'partially_paid') and i.kind in ('membership', 'other', 'dunning_fee')`.execute(db);
      receivables = { openCents: Number(r.rows[0]!.open), members: r.rows[0]!.members };
    }

    let donations = null as z.infer<typeof dashboardFinance>['donations'];
    if (can(actor, 'donations', 'read')) {
      const d = await sql<{ total: number; donors: number }>`
        select coalesce(sum(amount_cents), 0)::bigint as total, count(distinct person_id)::int as donors
        from donation where organization_id = ${actor.organizationId} and voided_at is null
          and donated_on between ${`${year}-01-01`}::date and ${`${year}-12-31`}::date`.execute(db);
      donations = { year, totalCents: Number(d.rows[0]!.total), donors: d.rows[0]!.donors };
    }

    let euer = null as z.infer<typeof dashboardFinance>['euer'];
    if (level(actor, 'ledger') !== 'none' && scopeOf(actor, 'ledger', 'read') === null) {
      const e = await sql<{ kind: string; net: number }>`
        select a.kind, sum(case when a.kind = 'income' then l.credit_cents - l.debit_cents else l.debit_cents - l.credit_cents end)::bigint as net
        from journal_line l join journal_entry e on e.id = l.entry_id join ledger_account a on a.id = l.account_id
        where l.organization_id = ${actor.organizationId} and a.kind in ('income', 'expense')
          and e.entry_date between ${fy.start}::date and ${fy.end}::date
        group by a.kind`.execute(db);
      const income = Number(e.rows.find((r) => r.kind === 'income')?.net ?? 0);
      const expense = Number(e.rows.find((r) => r.kind === 'expense')?.net ?? 0);
      euer = { period: fy.label, incomeCents: income, expenseCents: expense, resultCents: income - expense };
    }

    const r = fee.rows[0]!;
    return { asOf: today, feeTargetCentsPerYear: Number(r.target), liability: { liable: r.liable, free: r.free }, paymentMix, receivables, donations, euer };
  });

  app.get('/reports/dashboard/todos', {
    schema: { tags: ['system'], summary: 'Übersicht: Aufgaben-Kacheln (offene Anträge, säumige Beiträge, fehlende Mandate, ohne E-Mail)', response: { 200: dashboardTodos } },
  }, async (req) => {
    const actor = requireActor(req);
    requirePermission(actor, 'members', 'read');
    const today = await orgToday(db, actor.organizationId);
    const scoped = scopedMembers(actor, today);
    const tiles: z.infer<typeof dashboardTodos> = [];
    const count = async (where: ReturnType<typeof sql>) =>
      Number((await sql<{ n: number }>`select count(*)::int as n from member join person on person.id = member.person_id
        where member.organization_id = ${actor.organizationId} and ${scoped} and ${where}`.execute(db)).rows[0]!.n);

    // Applications (open and online) are deliberately absent: "Jetzt dran" above already lists them, and the same
    // number twice on one page reads like two separate piles of work. What stays here is data hygiene, which
    // "Jetzt dran" does not cover.
    const noEmail = await count(sql`nullif(trim(person.email), '') is null and ${memberToday(today)}`);
    if (noEmail) tiles.push({ key: 'no-email', label: 'Mitglieder ohne E-Mail', count: noEmail, href: '/mitglieder?email=missing' });

    if (can(actor, 'invoices', 'read')) {
      const overdue = await count(sql`${memberToday(today)} and exists (select 1 from invoice i where (i.member_id = member.id or i.recipient_person_id = person.id) and i.status in ('open', 'partially_paid') and i.kind in ('membership', 'other', 'dunning_fee'))`);
      if (overdue) tiles.push({ key: 'open-balance', label: 'Mitglieder mit offenem Saldo', count: overdue, href: '/mitglieder?offen=1' });
    }

    if (can(actor, 'fees', 'read') && can(actor, 'sepa', 'read')) {
      const noMandate = await count(sql`${memberToday(today)} and member.payment_method = 'direct_debit' and not exists (select 1 from sepa_mandate s where s.person_id = coalesce((select h.payer_person_id from household h where h.id = member.household_id), person.id) and s.status = 'active')`);
      if (noMandate) tiles.push({ key: 'no-mandate', label: 'Lastschrift ohne gültiges Mandat', count: noMandate, href: '/mitglieder?zahlweise=direct_debit&mandat=none' });
    }

    return tiles;
  });
};

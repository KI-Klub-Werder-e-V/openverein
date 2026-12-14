import { createHash } from 'node:crypto';
import { z } from 'zod';
import { feeColumns, norm, parseCents, parseDate } from '../../shared/import.ts';
import { audit } from '../audit.ts';
import type { Db } from '../db.ts';
import { Problem } from '../http/problem.ts';
import type { Actor } from '../policy.ts';

/**
 * Fee assignments from a Netxp member list (B-spec netxp-import, part 2). Netxp never collected for the pilot club,
 * so there is one cutover date: assignments still running on it are taken over, billed from it, without admission fee.
 */

export const feeImportInput = z.object({
  fileName: z.string().max(200).optional(),
  content: z.string().max(5 * 1024 * 1024, 'Die Datei ist größer als 5 MB.'),
  /** first day OpenVerein bills; everything before it was settled in the old system */
  cutover: z.iso.date(),
  /** Netxp fee name → OpenVerein fee plan; null or missing = not taken over */
  plans: z.record(z.string().max(200), z.object({ feePlanId: z.uuid(), isMain: z.boolean() }).nullable()).default({}),
  planHash: z.string().max(100).optional(),
});
export type FeeImportInput = z.infer<typeof feeImportInput>;

export const feeSummaryDto = z.object({
  name: z.string(),
  /** assignments in the file still running on the cutover date */
  running: z.number(),
  /** distinct amounts Netxp shows for them, in cents */
  amounts: z.array(z.number()),
});

export interface Span {
  planId: string;
  planName: string;
  isMain: boolean;
  from: string;
  to: string | null;
}

const overlap = (a: Span, b: Span) => a.from <= (b.to ?? '9999-12-31') && b.from <= (a.to ?? '9999-12-31');

/** The rules the database enforces, as messages: one main fee per date, no overlap of the same fee type (against existing and other new ones). */
export function assignmentConflicts(fresh: Span[], existing: Span[]) {
  const out: string[] = [];
  fresh.forEach((a, i) => {
    for (const b of [...existing, ...fresh.slice(0, i)]) {
      if (!overlap(a, b)) continue;
      if (a.planId === b.planId) out.push(`„${a.planName}“ überschneidet sich mit einer anderen Zuordnung derselben Beitragsart.`);
      else if (a.isMain && b.isMain) out.push(`Zwei Hauptbeiträge zur selben Zeit: „${b.planName}“ und „${a.planName}“.`);
    }
  });
  return out;
}

export interface PlannedFees {
  line: number;
  action: 'create' | 'update' | 'skip' | 'error';
  name: string;
  messages: string[];
  memberId?: string;
  assignments: (Span & { firstPeriodStart: string | null; netxpName: string })[];
}

export async function planFees(q: Db, actor: Actor, body: FeeImportInput, table: { headers: string[]; rows: { cells: string[]; line: number }[] }) {
  const { headers, rows } = table;
  const fees = feeColumns(headers);
  if (!fees.length) throw new Problem(400, 'no-fees', 'Die Datei hat keine Beitragsspalten.', 'Erwartet werden je Beitragsart die Spalten „Name“, „Name_Austrittsdatum“ und „Betrag: Name“ aus der Netxp-Mitgliederliste mit allen Spalten.');
  const planIds = [...new Set(Object.values(body.plans).filter((p) => !!p).map((p) => p!.feePlanId))];
  const plans = planIds.length ? await q.selectFrom('fee_plan').select(['id', 'name', 'status']).where('organization_id', '=', actor.organizationId).where('id', 'in', planIds).execute() : [];
  for (const id of planIds) {
    const p = plans.find((x) => x.id === id);
    if (!p) throw new Problem(400, 'validation', 'Die Zuordnung nennt eine unbekannte Beitragsart.', 'Starte den Probelauf neu.');
    if (p.status !== 'active') throw new Problem(409, 'plan-retired', `Die Beitragsart „${p.name}“ ist stillgelegt.`);
  }
  const planName = new Map(plans.map((p) => [p.id, p.name]));
  const column = new Map(headers.map((h, j) => [norm(h), j]));
  const summary = new Map(fees.map((f) => [f.name, { name: f.name, running: 0, amounts: new Set<number>() }]));
  const planned: PlannedFees[] = [];
  for (const { cells, line } of rows) {
    const raw = (n: string) => cells[column.get(norm(n)) ?? -1]?.trim() ?? '';
    const name = [raw('Nachname'), raw('Vorname')].filter(Boolean).join(', ') || `Zeile ${line}`;
    const errors: string[] = [];
    // Members who left before the cutover pay nothing from it on, whatever their fee columns say.
    const exit = parseDate(raw('Austrittsdatum'));
    if (exit && exit < body.cutover) {
      planned.push({ line, name, assignments: [], action: 'skip', messages: [] });
      continue;
    }
    const running: { fee: (typeof fees)[number]; from: string; to: string | null }[] = [];
    for (const f of fees) {
      const startText = raw(f.start);
      if (!startText) continue;
      const from = parseDate(startText);
      const endText = raw(f.end);
      const to = endText ? parseDate(endText) : null;
      if (!from) errors.push(`${f.name}: Beginn „${startText}“ ist kein Datum.`);
      if (endText && !to) errors.push(`${f.name}: Ende „${endText}“ ist kein Datum.`);
      if (!from || (endText && !to) || (to && to < body.cutover)) continue;
      running.push({ fee: f, from, to });
      const s = summary.get(f.name)!;
      s.running++;
      const cents = parseCents(raw(f.amount));
      if (cents !== null) s.amounts.add(cents);
    }
    const mapped = running.filter((r) => body.plans[r.fee.name]);
    const base = { line, name, assignments: [] };
    if (errors.length) {
      planned.push({ ...base, action: 'error', messages: errors });
      continue;
    }
    if (!mapped.length) {
      planned.push({ ...base, action: 'skip', messages: [] });
      continue;
    }
    // The member from the member import: by Netxp ID, else by number.
    const id = raw('ID');
    const nr = raw('Nr.');
    const sel = q.selectFrom('member').innerJoin('person', 'person.id', 'member.person_id').select(['member.id', 'member.exit_date']).where('member.organization_id', '=', actor.organizationId);
    const member = (id ? await sel.where('person.source_system', '=', 'Netxp').where('person.source_id', '=', id).executeTakeFirst() : undefined) ?? (nr ? await sel.where('member.membership_number', '=', nr).executeTakeFirst() : undefined);
    if (!member) {
      planned.push({ ...base, action: 'error', messages: [`Kein Mitglied mit Netxp-ID ${id || '–'} oder Nr. ${nr || '–'}. Importiere zuerst die Mitglieder.`] });
      continue;
    }
    if (member.exit_date && member.exit_date < body.cutover) {
      planned.push({ ...base, action: 'skip', messages: ['Ausgetreten vor dem Stichtag.'], memberId: member.id });
      continue;
    }
    const existing = (await q.selectFrom('fee_assignment').innerJoin('fee_plan', 'fee_plan.id', 'fee_assignment.fee_plan_id').select(['fee_assignment.fee_plan_id', 'fee_plan.name', 'fee_assignment.is_main', 'fee_assignment.valid_from', 'fee_assignment.valid_to']).where('fee_assignment.member_id', '=', member.id).execute())
      .map((e) => ({ planId: e.fee_plan_id, planName: e.name, isMain: e.is_main, from: e.valid_from, to: e.valid_to }));
    const notes: string[] = [];
    const fresh: PlannedFees['assignments'] = [];
    for (const r of mapped) {
      const p = body.plans[r.fee.name]!;
      if (existing.some((e) => e.planId === p.feePlanId && e.from === r.from)) {
        notes.push(`„${planName.get(p.feePlanId)}“ ist schon zugeordnet.`);
        continue;
      }
      fresh.push({ planId: p.feePlanId, planName: planName.get(p.feePlanId)!, isMain: p.isMain, from: r.from, to: r.to, firstPeriodStart: r.from <= body.cutover ? body.cutover : null, netxpName: r.fee.name });
    }
    const conflicts = assignmentConflicts(fresh, existing);
    if (conflicts.length) planned.push({ ...base, action: 'error', messages: conflicts, memberId: member.id });
    else planned.push({ ...base, action: fresh.length ? 'create' : 'skip', messages: notes, memberId: member.id, assignments: fresh });
  }
  const counts = { create: 0, update: 0, skip: 0, error: 0 };
  for (const p of planned) counts[p.action]++;
  const planHash = createHash('sha256').update(JSON.stringify(['fees', body.content, body.cutover, Object.entries(body.plans).sort(), planned.map((p) => [p.line, p.action, p.memberId ?? null, p.assignments.map((a) => [a.planId, a.isMain, a.from, a.to])])])).digest('hex').slice(0, 32);
  return { fees: [...summary.values()].map((s) => ({ name: s.name, running: s.running, amounts: [...s.amounts].sort((a, b) => a - b) })), planned, counts, planHash };
}

/** Writes the assignments of one planned row (inside the row's savepoint). */
export async function applyFees(tx: Db, actor: Actor, runId: string, r: PlannedFees) {
  for (const a of r.assignments) {
    await tx.insertInto('fee_assignment').values({ organization_id: actor.organizationId, member_id: r.memberId!, fee_plan_id: a.planId, is_main: a.isMain, valid_from: a.from, valid_to: a.to, first_period_start: a.firstPeriodStart, import_run_id: runId }).execute();
    await audit(tx, actor.organizationId, actor, { action: 'member.fee_assigned', entityType: 'member', entityId: r.memberId!, diff: { plan: [null, a.planName], validFrom: [null, a.from], firstPeriodStart: [null, a.firstPeriodStart], source: [null, `Netxp: ${a.netxpName}`] } });
  }
}

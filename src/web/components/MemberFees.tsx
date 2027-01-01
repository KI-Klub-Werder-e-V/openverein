import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { Link } from 'react-router';
import { addDays, formatDate } from '../../shared/dates.ts';
import { euro, PAYMENT_METHOD_LABEL, PAYMENT_METHODS, type memberFees, type Plan } from '../../shared/fees.ts';
import type { InvoiceListItem } from '../../shared/invoices.ts';
import { api, ApiError } from '../lib/api.ts';
import { todayLocal } from '../lib/hooks.ts';
import { Field } from './Field.tsx';
import { MoneyField } from './MoneyField.tsx';

type Fees = z.infer<typeof memberFees>;
interface Calc { lines: { key: string; text: string; amountCents: number; explanation: string; catchUp: boolean }[]; skipped: { reason: string }[]; totalCents: number }

/** Fee assignments, payment method, a no-side-effect fee calculator and the member's invoices. */
export function MemberFees({ memberId, joinDate, canWrite, canSeeInvoices }: { memberId: string; joinDate: string | null; canWrite: boolean; canSeeInvoices: boolean }) {
  const qc = useQueryClient();
  const fees = useQuery({ queryKey: ['member-fees', memberId], queryFn: () => api<Fees>(`/members/${memberId}/fees`) });
  const plans = useQuery({ queryKey: ['fee-plans', false], queryFn: () => api<Plan[]>('/fee-plans'), enabled: canWrite });
  const invoices = useQuery({ queryKey: ['invoices', `member=${memberId}`], queryFn: () => api<{ items: InvoiceListItem[] }>(`/invoices?memberId=${memberId}&status=all&limit=10`), enabled: canSeeInvoices });
  const [until, setUntil] = useState(`${todayLocal().slice(0, 4)}-12-31`);
  const calc = useQuery({ queryKey: ['fee-calc', memberId, until, fees.data], queryFn: () => api<Calc>(`/members/${memberId}/fee-calculator?until=${until}`), enabled: !!fees.data?.assignments.length });
  const [adding, setAdding] = useState<string | null>(null);
  const replacing = fees.data?.assignments.find((a) => a.id === adding);
  const [start, setStart] = useState('');
  const [ending, setEnding] = useState<string | null>(null);

  /** assignment whose pause/reduction form is open */
  const [adjusting, setAdjusting] = useState<string | null>(null);
  /** assignment whose correction form is open (only while nothing is billed) */
  const [editingA, setEditingA] = useState<string | null>(null);
  const [error, setError] = useState<ApiError>();
  // Fee changes touch the member record too (payment method): the sheet reloads its version.
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['member-fees', memberId] }), qc.invalidateQueries({ queryKey: ['member', memberId] })]);

  function openAssignment(id: string, date: string) {
    setError(undefined);
    setEditingA(null);
    setAdjusting(null);
    setEnding(null);
    setStart(date);
    setAdding(id);
  }

  async function call(fn: () => Promise<unknown>) {
    setError(undefined);
    try {
      await fn();
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e : undefined);
      return false;
    }
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const override = f.get('overrideCents');
    if (override === 'NaN') return;
    const ok = await call(() => api(`/members/${memberId}/fee-assignments`, {
      method: 'POST',
      body: { feePlanId: f.get('feePlanId'), replacesAssignmentId: replacing?.id, isMain: replacing?.isMain ?? (f.get('isMain') === 'main'), validFrom: start, overrideCents: override ? Number(override) : null, overrideReason: f.get('overrideReason') || null },
    }));
    if (ok) setAdding(null);
  }

  async function edit(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const override = f.get('overrideCents');
    if (override === 'NaN') return;
    const ok = await call(() => api(`/fee-assignments/${id}`, {
      method: 'PATCH',
      body: { validFrom: f.get('validFrom'), firstPeriodStart: f.get('firstPeriodStart') || null, validTo: f.get('validTo') || null, overrideCents: override ? Number(override) : null, overrideReason: f.get('overrideReason') || null },
    }));
    if (ok) setEditingA(null);
  }

  const f = fees.data;
  return (
    <section className="sheet-section" aria-labelledby="s-fees">
      <h3 id="s-fees">Beiträge</h3>
      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 'var(--s-3)' }}>{error.problem.errors?.map((x) => x.message).join(' ') ?? [error.problem.title, error.problem.detail].filter(Boolean).join(' ')}</div>}
      {f && (
        <>
          <dl className="facts">
            <dt>Zahlungsart</dt>
            <dd>
              {canWrite ? (
                <select className="select" aria-label="Zahlungsart" value={f.paymentMethod} onChange={(e) => void call(() => api(`/members/${memberId}/payment-method`, { method: 'PATCH', body: { paymentMethod: e.target.value } }))}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}
                </select>
              ) : PAYMENT_METHOD_LABEL[f.paymentMethod]}
            </dd>
          </dl>
          {f.assignments.length === 0 && <p className="muted" style={{ marginTop: 'var(--s-3)' }}>Noch kein Beitrag zugeordnet.</p>}
          <ol className="timeline" style={{ marginTop: 'var(--s-3)' }}>
            {f.assignments.map((a) => (
              <li key={a.id} style={{ gridTemplateColumns: '1fr auto' }}>
                <span>
                  <strong>{a.planName}</strong> <span className="muted">{a.householdTariff ? 'Haushaltstarif' : a.isMain ? 'Hauptbeitrag' : 'Zusatzbeitrag'} · ab {formatDate(a.validFrom)}{a.validTo && ` bis ${formatDate(a.validTo)}`}</span>
                  {a.overrideCents !== null && <div className="meta">Individuell {euro(a.overrideCents)}: {a.overrideReason}</div>}
                  {a.adjustments.length > 0 && (
                    <ul className="fee-adjustments" aria-label={`Pausen und Ermäßigungen ${a.planName}`}>
                      {a.adjustments.map((x) => (
                        <li key={x.id}>
                          <span>
                            {x.kind === 'pause' ? 'Pausiert' : `Ermäßigt um ${x.reductionPercent ? `${x.reductionPercent} %` : euro(x.reductionCents ?? 0)}`} {formatDate(x.startsOn)} bis {formatDate(x.endsOn)}
                            {x.startsOn <= todayLocal() && todayLocal() <= x.endsOn && <span className="pill">gerade</span>}
                            <span className="meta"> · {x.reason}</span>
                          </span>
                          {canWrite && <button className="btn btn-ghost" aria-label={`${x.kind === 'pause' ? 'Pause' : 'Ermäßigung'} ab ${formatDate(x.startsOn)} entfernen`} onClick={() => void call(() => api(`/fee-adjustments/${x.id}`, { method: 'DELETE', body: {} }))}>Entfernen</button>}
                        </li>
                      ))}
                    </ul>
                  )}
                </span>
                {canWrite && !a.householdTariff && (
                  <span className="actions-inline">
                    {!a.billed && <button className="btn btn-ghost" onClick={() => { setError(undefined); setEnding(null); setAdding(null); setAdjusting(null); setEditingA(editingA === a.id ? null : a.id); }}>Bearbeiten</button>}
                    {!a.billed && <button className="btn btn-ghost" onClick={() => void call(() => api(`/fee-assignments/${a.id}`, { method: 'DELETE', body: {} }))}>Löschen</button>}
                    {!a.validTo && adjusting !== a.id && <button className="btn btn-ghost" onClick={() => { setError(undefined); setAdding(null); setEnding(null); setEditingA(null); setAdjusting(a.id); }}>Pausieren oder ermäßigen</button>}
                    <button className="btn btn-ghost" onClick={() => openAssignment(a.id, todayLocal())}>Wechseln</button>
                    {!a.validTo && <button className="btn btn-ghost" onClick={() => { setError(undefined); setAdding(null); setEditingA(null); setAdjusting(null); setEnding(a.id); }}>Beenden</button>}
                  </span>
                )}
                {ending === a.id && (
                  <form className="inline-form" onSubmit={async (e) => {
                    e.preventDefault();
                    const validTo = new FormData(e.currentTarget).get('validTo');
                    if (await call(() => api(`/fee-assignments/${a.id}`, { method: 'PATCH', body: { validTo } }))) setEnding(null);
                  }}>
                    <Field label="Letzter Beitragstag" name="validTo" type="date" min={a.validFrom} required defaultValue={todayLocal()} />
                    <div className="actions-row"><button className="btn btn-primary">Ende speichern</button><button type="button" className="btn btn-ghost" onClick={() => setEnding(null)}>Abbrechen</button></div>
                  </form>
                )}
                {adjusting === a.id && <AdjustmentForm planName={a.planName} error={error} onCancel={() => setAdjusting(null)} onSave={async (body) => { if (await call(() => api(`/fee-assignments/${a.id}/adjustments`, { method: 'POST', body }))) setAdjusting(null); }} />}
              </li>
            ))}
          </ol>
          {editingA && (() => {
            const a = f.assignments.find((x) => x.id === editingA);
            if (!a) return null;
            return (
              <form className="inline-form" noValidate onSubmit={(e) => void edit(e, a.id)} aria-label={`${a.planName} bearbeiten`}>
                <p className="meta">Beginn, Startzeitraum und Betrag lassen sich nur ändern, solange nichts abgerechnet ist.</p>
                <div className="form-row">
                  <Field label="ab" name="validFrom" type="date" defaultValue={a.validFrom} />
                  <Field label="bis (optional)" name="validTo" type="date" defaultValue={a.validTo ?? ''} />
                </div>
                <div className="form-row">
                  <Field label="Erster Zeitraum ab (optional)" name="firstPeriodStart" type="date" defaultValue={a.firstPeriodStart ?? ''} />
                  <MoneyField label="Individueller Betrag (optional)" name="overrideCents" defaultCents={a.overrideCents ?? undefined} />
                </div>
                <Field label="Grund für den individuellen Betrag" name="overrideReason" defaultValue={a.overrideReason ?? ''} placeholder="z. B. Ermäßigung laut Vorstandsbeschluss" error={error?.fieldError('overrideReason')} />
                <div className="actions-row" style={{ marginTop: 0 }}><button className="btn btn-primary">Speichern</button><button type="button" className="btn btn-ghost" onClick={() => setEditingA(null)}>Abbrechen</button></div>
              </form>
            );
          })()}
          {canWrite && !adding && <div className="actions-row"><button className="btn" onClick={() => openAssignment('new', joinDate ?? todayLocal())}>Beitrag zuordnen</button></div>}
          {adding && (
            <form key={adding} className="inline-form" onSubmit={add}>
              {replacing && <p className="hint">{replacing.planName} ({replacing.isMain ? 'Hauptbeitrag' : 'Zusatzbeitrag'}) {start === replacing.validFrom ? 'wird ab Beginn ersetzt.' : start && start > replacing.validFrom ? `endet am ${formatDate(addDays(start, -1))}.` : 'soll gewechselt werden.'} Pausen und Ermäßigungen werden nicht übertragen.</p>}
              <div className="form-row">
                <div className="field">
                  <label htmlFor="fp">Beitragsart</label>
                  <select id="fp" name="feePlanId" className="select" required defaultValue={replacing ? '' : undefined} style={{ width: '100%' }}>
                    {replacing && <option value="" disabled>Beitragsart wählen</option>}
                    {plans.data?.filter((p) => !p.householdMinMembers).map((p) => {
                      const price = p.versions.findLast((v) => v.validFrom <= start);
                      return <option key={p.id} value={p.id}>{p.name} ({price ? euro(price.amountCents) : 'noch kein Preis'})</option>;
                    })}
                  </select>
                </div>
                <Field label="ab" name="validFrom" type="date" required value={start} onChange={(e) => setStart(e.target.value)} min={replacing?.validFrom ?? joinDate ?? undefined} max={replacing?.validTo ?? undefined} />
              </div>
              <div className="form-row">
                {!replacing && <div className="field">
                  <label htmlFor="ism">Art</label>
                  <select id="ism" name="isMain" className="select" style={{ width: '100%' }} defaultValue={f.assignments.some((a) => a.isMain && !a.validTo) ? 'addon' : 'main'}>
                    <option value="main">Hauptbeitrag</option>
                    <option value="addon">Zusatzbeitrag (z. B. Abteilung)</option>
                  </select>
                </div>}
                <MoneyField label="Individueller Betrag (optional)" name="overrideCents" />
              </div>
              <Field label="Grund für den individuellen Betrag" name="overrideReason" placeholder="z. B. Ermäßigung laut Vorstandsbeschluss" error={error?.fieldError('overrideReason')} />
              <div className="actions-row" style={{ marginTop: 0 }}><button className="btn btn-primary" disabled={!start || (adding !== 'new' && !replacing)}>{replacing ? 'Wechsel speichern' : 'Zuordnen'}</button><button type="button" className="btn btn-ghost" onClick={() => setAdding(null)}>Abbrechen</button></div>
            </form>
          )}
          {f.assignments.length > 0 && (
            <div style={{ marginTop: 'var(--s-4)' }}>
              <div className="inline-edit" style={{ gap: 'var(--s-3)' }}>
                <strong>Beitragsrechner</strong>
                <span className="muted">noch nicht berechnet bis</span>
                <input type="date" className="input" style={{ width: 'auto' }} aria-label="Berechnen bis" value={until} onChange={(e) => e.target.value && setUntil(e.target.value)} />
              </div>
              {calc.data && (
                <ul className="timeline">
                  {calc.data.lines.map((l) => <li key={l.key} style={{ gridTemplateColumns: '1fr auto' }}><span>{l.text}<div className="meta">{l.explanation}</div></span><span className="num">{euro(l.amountCents)}</span></li>)}
                  {calc.data.lines.length === 0 && <li style={{ gridTemplateColumns: '1fr' }}><span className="muted">{calc.data.skipped[0]?.reason ?? 'Nichts offen.'}</span></li>}
                  {calc.data.lines.length > 1 && <li style={{ gridTemplateColumns: '1fr auto' }}><strong>Summe</strong><strong className="num">{euro(calc.data.totalCents)}</strong></li>}
                </ul>
              )}
            </div>
          )}
        </>
      )}
      {canSeeInvoices && invoices.data && invoices.data.items.length > 0 && (
        <div style={{ marginTop: 'var(--s-4)' }}>
          <strong>Rechnungen</strong>
          <ul className="timeline">
            {invoices.data.items.map((i) => (
              <li key={i.id} style={{ gridTemplateColumns: '7rem 1fr auto' }}>
                <Link to={`/rechnungen/${i.id}`} className="num">{i.number ?? 'Entwurf'}</Link>
                <span className="muted">{formatDate(i.issueDate)}{i.openCents > 0 && ` · offen ${euro(i.openCents)}`}</span>
                <span className="num">{euro(i.totalCents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** P3: one decision (pause or reduction) as radio rows with the consequence in the second line; the button names the effect. */
function AdjustmentForm({ planName, error, onSave, onCancel }: { planName: string; error?: ApiError; onSave: (body: unknown) => Promise<void>; onCancel: () => void }) {
  const [kind, setKind] = useState<'pause' | 'reduction'>('pause');
  const [by, setBy] = useState<'percent' | 'cents'>('percent');
  const today = todayLocal();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const amount = f.get('amount');
    if (amount === 'NaN') return;
    await onSave({
      kind,
      startsOn: f.get('startsOn'),
      endsOn: f.get('endsOn'),
      reason: f.get('reason'),
      ...(kind === 'reduction' ? (by === 'percent' ? { reductionPercent: Number(f.get('percent')) || null } : { reductionCents: amount ? Number(amount) : null }) : {}),
    });
  }
  return (
    <form className="inline-form fee-adjust" noValidate onSubmit={submit} aria-label={`${planName} pausieren oder ermäßigen`} style={{ gridColumn: '1 / -1' }}>
      <fieldset className="fee-adjust-kind">
        <legend className="sr-only">Was soll gelten?</legend>
        <label className="radio-row"><input type="radio" name="kind" checked={kind === 'pause'} onChange={() => setKind('pause')} /><span><strong>Pause</strong><span className="meta">Für diese Tage wird nichts berechnet, ein angebrochener Monat zählt voll.</span></span></label>
        <label className="radio-row"><input type="radio" name="kind" checked={kind === 'reduction'} onChange={() => setKind('reduction')} /><span><strong>Befristete Ermäßigung</strong><span className="meta">Zeiträume, die in dieser Zeit beginnen, kosten weniger.</span></span></label>
      </fieldset>
      <div className="form-row">
        <Field label="Von" name="startsOn" type="date" defaultValue={today} error={error?.fieldError('startsOn')} />
        <Field label="Bis" name="endsOn" type="date" error={error?.fieldError('endsOn')} />
      </div>
      {kind === 'reduction' && (
        <div className="form-row">
          <div className="field">
            <label htmlFor="adj-by">Ermäßigung</label>
            <select id="adj-by" className="select" style={{ width: '100%' }} value={by} onChange={(e) => setBy(e.target.value as 'percent' | 'cents')}>
              <option value="percent">um Prozent</option>
              <option value="cents">um einen Betrag je Zeitraum</option>
            </select>
          </div>
          {by === 'percent'
            ? <Field label="Prozent" name="percent" type="number" min={1} max={100} defaultValue="50" error={error?.fieldError('reductionPercent') ?? error?.fieldError('reductionCents')} />
            : <MoneyField label="Betrag" name="amount" error={error?.fieldError('reductionCents')} />}
        </div>
      )}
      <Field label="Grund" name="reason" placeholder={kind === 'pause' ? 'z. B. Elternzeit, Verletzung, Auslandssemester' : 'z. B. Studium laut Nachweis'} error={error?.fieldError('reason')} />
      <div className="actions-row" style={{ marginTop: 0 }}>
        <button className="btn btn-primary">{kind === 'pause' ? 'Pause speichern' : 'Ermäßigung speichern'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Abbrechen</button>
      </div>
    </form>
  );
}

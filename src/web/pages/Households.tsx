import { CreateButton } from '../components/ListActions.tsx';
import { LoadingRows, SortTable, SortHead, SortedRows } from '../components/SortTable.tsx';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { Me } from '../../shared/auth.ts';
import { formatDate } from '../../shared/dates.ts';
import { euro, householdSizeLabel } from '../../shared/fees.ts';
import { HOUSEHOLD_RULE_KINDS, HOUSEHOLD_RULE_LABEL, householdNameMaxLength, type Household, type HouseholdSuggestion, type TariffPreview } from '../../shared/households.ts';
import { displayName, type MemberListItem } from '../../shared/members.ts';
import { MembersNav } from '../components/MemberFilters.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { api, ApiError } from '../lib/api.ts';
import { todayLocal } from '../lib/hooks.ts';
import { parseEuro } from '../lib/money.ts';
import { useTitle } from '../lib/useTitle.ts';

const problemText = (e: unknown) => (e instanceof ApiError ? (e.problem.errors?.map((x) => x.message).join(' ') ?? [e.problem.title, e.problem.detail].filter(Boolean).join(' ')) : 'Das hat nicht geklappt.');

/** Member search used to add members or pick the payer. */
export function MemberPick({ label, onPick, exclude = [] }: { label: string; onPick: (m: MemberListItem) => void; exclude?: string[] }) {
  const [term, setTerm] = useState('');
  const found = useQuery({ queryKey: ['member-pick', term], queryFn: () => api<{ items: MemberListItem[] }>(`/members?q=${encodeURIComponent(term)}&limit=6`), enabled: term.trim().length >= 2 });
  const id = `pick-${label.replace(/\W/g, '')}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name oder Nummer" autoComplete="off" />
      <ul className="timeline">
        {found.data?.items.filter((m) => !exclude.includes(m.id)).map((m) => (
          <li key={m.id} style={{ gridTemplateColumns: '1fr auto' }}>
            <span>{displayName(m)} <span className="meta">Nr. {m.membershipNumber}</span></span>
            <button type="button" className="btn btn-ghost" aria-label={`${displayName(m)} wählen`} onClick={() => { onPick(m); setTerm(''); }}>wählen</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Households({ me }: { me: Me }) {
  useTitle('Haushalte');
  const list = useQuery({ queryKey: ['households'], queryFn: () => api<Household[]>('/households') });
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const canWrite = me.permissions.members === 'write';
  const selected = list.data?.find((h) => h.id === open) ?? null;

  return (
    <div className="page">
      <p style={{ marginBottom: 'var(--s-4)' }}><Link to="/mitglieder">← Mitglieder</Link></p>
      <PageHead title="Haushalte" intro="Familien und Haushalte bekommen eine gemeinsame Beitragsrechnung an die zahlende Person, auf Wunsch mit Familienrabatt. Eingezogen wird mit deren Mandat." actions={canWrite ? <CreateButton onClick={() => setOpen('new')}>Haushalt anlegen</CreateButton> : undefined} />
      <MembersNav />
      {list.error && <div className="alert alert-error" role="alert">{problemText(list.error)}</div>}
      <div className="table-wrap">
        {list.data?.length === 0 ? (
          <p className="empty">Noch keine Haushalte.</p>
        ) : (
          <SortTable className="table" aria-label="Haushalte">
            <thead><tr><SortHead column="name">Haushalt</SortHead><SortHead column="payerName">Zahlt</SortHead><SortHead column="members" className="hide-sm">Mitglieder</SortHead><SortHead column="currentRule" className="hide-sm">Rabatt</SortHead></tr></thead>
            <tbody>
              {list.isPending && <LoadingRows columns={4} />}
              <SortedRows rows={list.data} by={{
                name: h => h.name,
                payerName: h => h.payerName,
                members: h => h.members.map(m => m.name).join(', '),
                currentRule: h => h.currentRule,
              }}>{(h) => (
                <tr key={h.id} onClick={() => setOpen(h.id)} style={{ cursor: 'pointer' }}>
                  <td><button className="link-btn name" onClick={(e) => { e.stopPropagation(); setOpen(h.id); }}>{h.name}</button></td>
                  <td>{h.payerName}</td>
                  <td className="hide-sm">{h.members.map((m) => m.name).join(', ')}</td>
                  <td className="hide-sm">{h.currentRule}</td>
                </tr>
              )}</SortedRows>
            </tbody>
          </SortTable>
        )}
      </div>
      {canWrite && <Suggestions onCreated={(id) => setOpen(id)} />}
      {open === 'new' && <CreateHousehold onClose={() => setOpen(null)} onCreated={(id) => setOpen(id)} />}
      {selected && <HouseholdSheet h={selected} canWrite={canWrite} canRules={canWrite && me.permissions.fees === 'write'} onClose={() => setOpen(null)} />}
    </div>
  );
}

/**
 * Members who pay by direct debit from one and the same account, and are in no household yet.
 * Nothing is grouped on its own: an account can also be shared by people who are not a family.
 */
function Suggestions({ onCreated }: { onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['household-suggestions'], queryFn: () => api<HouseholdSuggestion[]>('/households/suggestions') });
  const [selected, setSelected] = useState<HouseholdSuggestion>();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  if (!list.data?.length && !selected) return null;

  function closeSuggestion() {
    setSelected(undefined);
    setError(undefined);
  }

  async function act(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError(undefined);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['household-suggestions'] });
      void qc.invalidateQueries({ queryKey: ['households'] });
    } catch (err) {
      setError(problemText(err));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <section className="section" aria-labelledby="hh-sug">
      <h2 id="hh-sug">Mögliche Haushalte</h2>
      <p className="muted">Diese Mitglieder zahlen per Lastschrift von demselben Konto. Zugeordnet wird nichts von selbst — ein Konto können sich auch Leute teilen, die keine Familie sind.</p>
      {error && !selected && <div className="alert alert-error" role="alert">{error}</div>}
      <ul className="timeline">
        {list.data?.map((s) => {
          const key = s.memberIds.join(',');
          // Genannt werden die, die dazukommen: Beim Nachtragen stehen die übrigen schon im Haushalt.
          const neue = s.members.filter((m) => !m.inHousehold);
          const who = neue.map((m) => m.name).join(', ');
          return (
            <li key={key} className="household-suggestion">
              <div>
                <strong>{who}</strong>
                <span className="meta"> – Konto von {s.accountHolder} · IBAN endet auf {s.ibanLast4} · {s.household ? `${s.household.name} besteht schon` : `${s.members.length} Mitglieder`}</span>
              </div>
              <div className="actions-inline">
                {/* Not „Haushalt anlegen“: the page's own button is called that, and one name for two different
                    things leaves anyone listening rather than looking unable to tell them apart. Each row says
                    whom it is about, because several suggestions stand below one another. */}
                {s.household ? (
                  <button className="btn btn-primary" disabled={busy === key} aria-label={`${who} zu ${s.household.name} hinzufügen`} onClick={() => void act(key, async () => {
                    const hh = s.household!;
                    // Geändert wird mit der ganzen Mitgliederliste. Frisch geladen, sonst flöge heraus, wer seit dem Öffnen der Seite dazukam.
                    const now = (await api<Household[]>('/households')).find((h) => h.id === hh.id)?.members.map((m) => m.memberId) ?? hh.memberIds;
                    await api(`/households/${hh.id}`, { method: 'PATCH', body: { memberIds: [...new Set([...now, ...neue.map((m) => m.memberId)])] } });
                    onCreated(hh.id);
                  })}>Zu {s.household.name} hinzufügen</button>
                ) : (
                  <button className="btn btn-primary" disabled={!!busy} aria-label={`${who} als Haushalt zusammenfassen`} onClick={() => {
                    setError(undefined);
                    setName(s.suggestedName);
                    setSelected(s);
                  }}>Zusammenfassen</button>
                )}
                <button className="btn btn-ghost" disabled={busy === key} aria-label={`${who} nicht zusammen`} onClick={() => void act(key, () => api('/households/suggestions/dismiss', { method: 'POST', body: { memberIds: s.memberIds } }))}>Nicht zusammen</button>
              </div>
            </li>
          );
        })}
      </ul>
      {selected && <Sheet title="Haushalt zusammenfassen" open onClose={closeSuggestion}>
        <form className="form" onSubmit={(e) => {
          e.preventDefault();
          if (busy || !name.trim()) return;
          void act(selected.memberIds.join(','), async () => {
            const payer = selected.members.find((m) => m.isAccountHolder) ?? selected.members[0]!;
            const h = await api<Household>('/households', { method: 'POST', body: { name: name.trim(), payerPersonId: payer.personId, memberIds: selected.memberIds } });
            setSelected(undefined);
            onCreated(h.id);
          });
        }}>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <p>{selected.members.map((m) => m.name).join(', ')}</p>
          <div className="field"><label htmlFor="suggested-household-name">Haushaltsname</label>
            <input id="suggested-household-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={householdNameMaxLength} required />
          </div>
          <div className="actions-row">
            <button className="btn btn-primary" disabled={!!busy || !name.trim()}>Haushalt anlegen</button>
            <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={closeSuggestion}>Abbrechen</button>
          </div>
        </form>
      </Sheet>}
    </section>
  );
}

function CreateHousehold({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [members, setMembers] = useState<MemberListItem[]>([]);
  const [payer, setPayer] = useState<string>('');
  const [error, setError] = useState<string>();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      const h = await api<Household>('/households', { method: 'POST', body: { name, payerPersonId: payer || members[0]?.personId, memberIds: members.map((m) => m.id) } });
      await qc.invalidateQueries({ queryKey: ['households'] });
      onCreated(h.id);
    } catch (err) {
      setError(problemText(err));
    }
  }
  return (
    <Sheet title="Haushalt anlegen" open onClose={onClose}>
      <form className="form" noValidate onSubmit={(e) => void submit(e)}>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="field"><label htmlFor="hh-name">Name</label><input id="hh-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Familie Becker" autoFocus /></div>
        <ul className="timeline" aria-label="Mitglieder im Haushalt">
          {members.map((m) => (
            <li key={m.id} style={{ gridTemplateColumns: '1fr auto' }}>
              <label className="check"><input type="radio" name="payer" checked={(payer || members[0]?.personId) === m.personId} onChange={() => setPayer(m.personId)} /> {displayName(m)} <span className="meta">zahlt</span></label>
              <button type="button" className="btn btn-ghost" aria-label={`${displayName(m)} entfernen`} onClick={() => setMembers(members.filter((x) => x.id !== m.id))}>entfernen</button>
            </li>
          ))}
        </ul>
        <MemberPick label="Mitglied hinzufügen" exclude={members.map((m) => m.id)} onPick={(m) => setMembers([...members, m])} />
        <div className="actions-row"><button className="btn btn-primary" disabled={!name.trim() || !members.length}>Anlegen</button><button type="button" className="btn btn-ghost" onClick={onClose}>Abbrechen</button></div>
      </form>
    </Sheet>
  );
}

function HouseholdSheet({ h, canWrite, canRules, onClose }: { h: Household; canWrite: boolean; canRules: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState<string>();
  const [kind, setKind] = useState<(typeof HOUSEHOLD_RULE_KINDS)[number]>('percent');
  const [draftName, setDraftName] = useState<string>();
  const [savingName, setSavingName] = useState(false);
  async function rename(e: FormEvent) {
    e.preventDefault();
    if (!draftName?.trim() || savingName) return;
    setSavingName(true);
    setError(undefined);
    try {
      await api(`/households/${h.id}`, { method: 'PATCH', body: { name: draftName.trim() } });
      await Promise.all(['households', 'household-suggestions', 'member-payer'].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      setDraftName(undefined);
    } catch (err) {
      setError(problemText(err));
    } finally {
      setSavingName(false);
    }
  }
  const [confirmDelete, setConfirmDelete] = useState(false);

  const plans = useQuery({ queryKey: ['fee-plans', false],
    queryFn: () => api<{ id: string; name: string; householdMinMembers: number | null; householdMaxMembers: number | null }[]>('/fee-plans'), enabled: canRules && canWrite });
  const [tariff, setTariff] = useState<{ preview: TariffPreview; body: { feePlanId: FormDataEntryValue | null; validFrom: FormDataEntryValue | null } }>();
  async function previewTariff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { feePlanId: f.get('plan') || null, validFrom: f.get('tariffFrom') };
    setError(undefined);
    try {
      const preview = await api<TariffPreview>(`/households/${h.id}/tariff/preview`, { method: 'POST', body });
      setTariff({ body, preview });
    } catch (err) {
      setError(problemText(err));
    }
  }

  async function run(fn: () => Promise<unknown>) {
    setError(undefined);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['households'] });
    } catch (err) {
      setError(problemText(err));
    }
  }
  const setMembers = (ids: string[], payerPersonId?: string) => run(() => api(`/households/${h.id}`, { method: 'PATCH', body: { memberIds: ids, ...(payerPersonId ? { payerPersonId } : {}) } }));
  async function addRule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => (f.get(k) ? Number(String(f.get(k)).replace(',', '.')) : null);
    await run(() => api(`/households/${h.id}/rules`, { method: 'POST', body: { validFrom: f.get('validFrom'), kind, fromNth: num('fromNth'), percentBp: num('percent') === null ? null : Math.round(num('percent')! * 100), capCents: kind === 'cap' ? parseEuro(String(f.get('cap') ?? '')) : null } }));
  }

  return (
    <Sheet title={h.name} open onClose={onClose}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {canWrite && (draftName === undefined
        ? <button className="btn btn-ghost" onClick={() => setDraftName(h.name)}>Haushalt umbenennen</button>
        : <form className="form" onSubmit={(e) => void rename(e)}>
          <div className="field"><label htmlFor="rename-household">Haushaltsname</label>
            <input id="rename-household" className="input" value={draftName} maxLength={householdNameMaxLength} autoFocus onChange={(e) => setDraftName(e.target.value)} />
          </div>
          <div className="actions-row">
            <button className="btn btn-primary" disabled={savingName || !draftName.trim() || draftName.trim() === h.name}>Namen speichern</button>
            <button type="button" className="btn btn-ghost" disabled={savingName} onClick={() => setDraftName(undefined)}>Abbrechen</button>
          </div>
        </form>)}
      <section className="sheet-section" aria-labelledby="hh-members">
        <h3 id="hh-members">Mitglieder</h3>
        <p className="muted" style={{ marginTop: 0 }}>Es zahlt <strong>{h.payerName}</strong>. Die Beiträge aller Mitglieder kommen auf eine Rechnung.</p>
        <ul className="timeline">
          {h.members.map((m) => (
            <li key={m.memberId} style={{ gridTemplateColumns: '1fr auto' }}>
              <span>{m.name} <span className="meta">Nr. {m.membershipNumber}{m.birthDate ? ` · geb. ${formatDate(m.birthDate)}` : ''}{m.personId === h.payerPersonId ? ' · zahlt' : ''}</span></span>
              {canWrite && (
                <span style={{ display: 'inline-flex', gap: 'var(--s-1)' }}>
                  {m.personId !== h.payerPersonId && <button className="btn btn-ghost" aria-label={`${m.name} als zahlende Person`} onClick={() => void run(() => api(`/households/${h.id}`, { method: 'PATCH', body: { payerPersonId: m.personId } }))}>zahlt künftig</button>}
                  <button className="btn btn-ghost" aria-label={`${m.name} entfernen`} onClick={() => void setMembers(h.members.filter((x) => x.memberId !== m.memberId).map((x) => x.memberId))}>entfernen</button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {canWrite && <MemberPick label="Mitglied hinzufügen" exclude={h.members.map((m) => m.memberId)} onPick={(m) => void setMembers([...h.members.map((x) => x.memberId), m.id])} />}
      </section>

      {h.tariffs && <section className="sheet-section" aria-labelledby="hh-tariff">
        <h3 id="hh-tariff">Haushaltstarif</h3>
        <ul className="timeline">
          {h.tariffs.map((t) => <li key={t.id}><time dateTime={t.validFrom}>ab {formatDate(t.validFrom)}</time><span>{t.name}{t.validTo ? ` bis ${formatDate(t.validTo)}` : ''}</span></li>)}
        </ul>
        {canRules && canWrite && (tariff ? <div className="inline-form">
          <p><strong>{tariff.preview.planName ?? 'Haushaltstarif beenden'}</strong> ab {formatDate(tariff.preview.validFrom)}</p>
          {tariff.preview.planName && <p>{tariff.preview.memberCount} Mitglieder · es zahlt {tariff.preview.payerName}.</p>}
          {tariff.preview.ending.length > 0 && <>
            <p>Diese Hauptbeiträge enden vor dem Stichtag:</p>
            <ul>{tariff.preview.ending.map((a, i) => <li key={i}>{a.memberName}: {a.planName} (seit {formatDate(a.validFrom)})</li>)}</ul>
          </>}
          <div className="actions-row">
            <button type="button" className="btn btn-primary" onClick={() => void run(async () => {
              await api(`/households/${h.id}/tariff`, { method: 'PUT', body: tariff.body });
              setTariff(undefined);
            })}>Tarifwechsel bestätigen</button>
            <button type="button" className="btn btn-ghost" onClick={() => setTariff(undefined)}>Abbrechen</button>
          </div>
        </div> : <form className="inline-form" onSubmit={(e) => void previewTariff(e)}>
          <div className="form-row">
            <div className="field"><label htmlFor="hh-plan">Tarif</label><select className="select" id="hh-plan" name="plan">
              <option value="">Haushaltstarif beenden</option>
              {plans.data?.filter((p) => p.householdMinMembers).map((p) => <option key={p.id} value={p.id}>{p.name} ({householdSizeLabel(p.householdMinMembers!, p.householdMaxMembers)})</option>)}
            </select></div>
            <div className="field"><label htmlFor="hh-tariff-from">Tarifwechsel ab</label><input id="hh-tariff-from" name="tariffFrom" type="date" className="input" defaultValue={todayLocal()} required /></div>
          </div>
          <p className="hint">Du kannst auch einen noch nicht abgerechneten Stichtag in der Vergangenheit wählen. Beim Wechsel enden die bisherigen Hauptbeiträge vor dem Stichtag. Zusatzbeiträge bleiben bestehen. Nach dem Beenden kannst Du wieder Einzelbeiträge zuordnen.</p>
          <button className="btn">Tarifwechsel prüfen</button>
        </form>)}
      </section>}

      <section className="sheet-section" aria-labelledby="hh-rules">
        <h3 id="hh-rules">Familienrabatt</h3>
        <ul className="timeline">
          {h.rules.length === 0 && <li style={{ gridTemplateColumns: '1fr' }}><span className="muted">Kein Rabatt.</span></li>}
          {h.rules.map((r) => <li key={r.id}><time dateTime={r.validFrom}>ab {formatDate(r.validFrom)}</time><span>{r.label}</span></li>)}
        </ul>
        {canRules && (
          <form className="inline-form" noValidate onSubmit={(e) => void addRule(e)}>
            <div className="form-row">
              <div className="field"><label htmlFor="r-kind">Regel</label><select id="r-kind" className="select" style={{ width: '100%' }} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{HOUSEHOLD_RULE_KINDS.map((k) => <option key={k} value={k}>{HOUSEHOLD_RULE_LABEL[k]}</option>)}</select></div>
              <div className="field"><label htmlFor="r-from">Gilt ab</label><input id="r-from" name="validFrom" type="date" className="input" defaultValue={`${todayLocal().slice(0, 4)}-01-01`} /></div>
            </div>
            {(kind === 'percent' || kind === 'children_free') && (
              <div className="form-row">
                <div className="field"><label htmlFor="r-nth">{kind === 'percent' ? 'Ab dem … Mitglied' : 'Ab dem … Kind'}</label><input id="r-nth" key={kind} name="fromNth" className="input num" inputMode="numeric" defaultValue={kind === 'percent' ? 2 : 3} /></div>
                {kind === 'percent' && <div className="field"><label htmlFor="r-pct">Rabatt in %</label><input id="r-pct" name="percent" className="input num" inputMode="decimal" defaultValue={25} /></div>}
              </div>
            )}
            {kind === 'cap' && <div className="field"><label htmlFor="r-cap">Höchstbetrag je Beitragslauf</label><input id="r-cap" name="cap" className="input num" inputMode="decimal" placeholder={euro(30000)} /></div>}
            <div className="actions-row" style={{ marginTop: 0 }}><button className="btn">Regel speichern</button></div>
          </form>
        )}
      </section>

      {canWrite && (
        <section className="sheet-section">
          {confirmDelete ? (
            <div className="actions-row" style={{ marginTop: 0 }}>
              <span>Haushalt auflösen? Die Mitglieder bekommen wieder eigene Rechnungen.</span>
              <button className="btn btn-danger" onClick={() => void run(async () => { await api(`/households/${h.id}`, { method: 'DELETE' }); onClose(); })}>Auflösen</button>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Abbrechen</button>
            </div>
          ) : (
            <button className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>Haushalt auflösen …</button>
          )}
        </section>
      )}
    </Sheet>
  );
}

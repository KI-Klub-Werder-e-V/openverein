import { Field } from '../components/Field.tsx';
import { NavBadge } from '../components/NavBadge.tsx';
import { LoadingRows, SortTable, SortHead, SortedRows } from '../components/SortTable.tsx';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, useSearchParams } from 'react-router';
import type { Me } from '../../shared/auth.ts';
import { formatDate } from '../../shared/dates.ts';
import { CHECK_STATUS_LABEL, CHECK_STATUSES, letterWarnings, LETTER_PLACEHOLDERS, type CheckStatus, type PoliceCheckRow } from '../../shared/policeChecks.ts';
import { CheckStatusBadge } from '../components/MemberPoliceChecks.tsx';
import { MemberSheet } from '../components/MemberSheet.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { api, ApiError, downloadPdf } from '../lib/api.ts';
import { problemText } from '../components/MandateLetters.tsx';
import { useTitle } from '../lib/useTitle.ts';

const EMPTY: Record<CheckStatus | 'all', string> = {
  all: 'Noch niemand braucht ein Führungszeugnis. Markiere unter Gruppen die Gruppen, deren Mitglieder mit Kindern und Jugendlichen arbeiten.',
  missing: 'Allen, die eines brauchen, liegt eine Einsicht vor.',
  overdue: 'Kein Führungszeugnis ist abgelaufen.',
  entry: 'Bei keiner Einsicht lag ein Eintrag nach § 72a vor.',
  due: 'In den nächsten drei Monaten wird keines fällig.',
  valid: 'Noch keine gültige Einsicht.',
};

const INTRO = 'Wer im Verein mit Kindern und Jugendlichen arbeitet, legt ein erweitertes Führungszeugnis vor (§ 72a SGB VIII). Gespeichert wird nur, dass und wann Du es eingesehen hast und ob ein Eintrag vorlag, nie eine Kopie.';

interface Settings { validYears: number; letterTemplate: string; letterCustom: boolean; letterActivity: string; letterSignature: boolean; signatureStored: boolean }
const settingsQuery = { queryKey: ['police-checks', 'settings'], queryFn: () => api<Settings>('/police-checks/settings') };

/** List and settings share the heading, so the tabs sit under one title instead of two pages looking unrelated. */
function Layout({ canWrite, children }: { canWrite: boolean; children: React.ReactNode }) {
  return (
    <div className="page">
      <PageHead title="Führungszeugnisse" intro={INTRO} />
      {canWrite && (
        <nav className="subnav" aria-label="Führungszeugnisse">
          <NavLink to="/fuehrungszeugnisse" end>Liste <NavBadge section="/fuehrungszeugnisse" /></NavLink>
          <NavLink to="/fuehrungszeugnisse/einstellungen">Einstellungen</NavLink>
        </nav>
      )}
      {children}
    </div>
  );
}

/** Extended police certificates (§ 72a SGB VIII): who needs one, who is missing, what falls due. */
export function PoliceChecks({ me }: { me: Me }) {
  useTitle('Führungszeugnisse');
  const canWrite = me.permissions.proofs === 'write';
  const [params, setParams] = useSearchParams();
  const status = (CHECK_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as CheckStatus) : null;
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [batch, setBatch] = useState(false);
  const { data: rows, isPending } = useQuery({ queryKey: ['police-checks', 'list'], queryFn: () => api<PoliceCheckRow[]>('/police-checks') });
  const shown = rows?.filter((r) => !status || r.status === status);
  const count = (s: CheckStatus) => rows?.filter((r) => r.status === s).length ?? 0;
  const setStatus = (s: CheckStatus | null) => { setParams(s ? { status: s } : {}, { replace: true }); setSelected(new Set()); };
  // Only members can be written to: someone who only ever appears through a group has no file to write from.
  const pickable = shown?.filter((r) => r.memberId) ?? [];
  const allPicked = pickable.length > 0 && pickable.every((r) => selected.has(r.memberId!));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const picked = (rows ?? []).filter((r) => r.memberId && selected.has(r.memberId));
  // Without a group that asks for one, the letter cannot name an activity by itself: then the batch needs a wording.
  const needWording = picked.some((r) => r.requiredBy.length === 0);

  return (
    <Layout canWrite={canWrite}>
      <div className="toolbar">
        <div className="segmented checks-filter" role="group" aria-label="Status">
          <button aria-pressed={!status} onClick={() => setStatus(null)}>Alle</button>
          {CHECK_STATUSES.map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>{CHECK_STATUS_LABEL[s]} <span className="num">{count(s)}</span></button>)}
        </div>
      </div>
      {canWrite && selected.size > 0 && (
        <div className="bulkbar" role="toolbar" aria-label="Auswahl">
          <strong>{selected.size} ausgewählt</strong>
          <button type="button" className="linklike" onClick={() => setSelected(new Set())}>Auswahl aufheben</button>
          <span className="bulk-actions">
            {/* Icon and a label the bar may hide: on a phone it shrinks its buttons to a square, and bare text would be cut off. */}
            <button className="btn" onClick={() => setBatch(true)}><FileText size={16} aria-hidden /><span className="lbl">Bestätigungsschreiben</span></button>
          </span>
        </div>
      )}
      <div className="table-wrap">
        {shown && shown.length === 0 ? (
          <div className="empty-state"><p>{EMPTY[status ?? 'all']}</p>{!status && me.permissions.groups !== 'none' && <Link className="btn" to="/gruppen">Zu den Gruppen</Link>}</div>
        ) : (
          <SortTable className="table" aria-label="Führungszeugnisse">
            <thead><tr>
              {canWrite && <th className="cb"><input type="checkbox" aria-label="Alle sichtbaren auswählen" checked={allPicked} disabled={!pickable.length} onChange={() => setSelected(allPicked ? new Set() : new Set(pickable.map((r) => r.memberId!)))} /></th>}
              <SortHead column="name">Name</SortHead><SortHead column="status">Status</SortHead><SortHead column="required" className="hide-sm">Nötig in</SortHead><SortHead column="inspectedOn" className="num hide-sm">Eingesehen</SortHead><SortHead column="validUntil" className="num">Fällig</SortHead></tr></thead>
            <tbody>
              {isPending && <LoadingRows columns={canWrite ? 6 : 5} />}
              <SortedRows rows={shown} by={{
                name: r => r.name,
                status: r => CHECK_STATUS_LABEL[r.status],
                required: r => r.requiredBy.join(', '),
                inspectedOn: r => r.inspectedOn,
                validUntil: r => r.validUntil,
              }}>{(r) => (
                <tr key={r.personId} data-href={r.memberId ? '' : undefined} tabIndex={r.memberId ? 0 : undefined} onClick={() => r.memberId && setOpenId(r.memberId)} onKeyDown={(e) => e.key === 'Enter' && r.memberId && setOpenId(r.memberId)}>
                  {canWrite && (
                    <td className="cb" onClick={(e) => e.stopPropagation()}>
                      {r.memberId && <input type="checkbox" aria-label={`${r.name} auswählen`} checked={selected.has(r.memberId)} onChange={() => toggle(r.memberId!)} />}
                    </td>
                  )}
                  <td className="name">{r.name}</td>
                  <td><CheckStatusBadge status={r.status} /></td>
                  <td className="hide-sm muted">{r.requiredBy.join(', ') || 'keine Pflicht'}</td>
                  <td className="num hide-sm">{formatDate(r.inspectedOn) || '—'}</td>
                  <td className="num">{formatDate(r.validUntil) || '—'}</td>
                </tr>
              )}</SortedRows>
            </tbody>
          </SortTable>
        )}
      </div>
      <MemberSheet id={openId} onClose={() => setOpenId(null)} canWrite={me.permissions.members === 'write'} permissions={me.permissions} />
      <LetterBatch open={batch} memberIds={[...selected]} needWording={needWording} onClose={() => setBatch(false)} onDone={() => { setBatch(false); setSelected(new Set()); }} />
    </Layout>
  );
}

/**
 * Letters for everybody picked, in one PDF sorted by postcode. The wording of the activity is asked here and
 * not taken silently from the groups: for someone no group asks for, there is nothing to take.
 */
interface SendResult { messageId: string | null; sent: number; alreadyQueued: number; toPrint: { memberId: string; name: string; reason: string }[] }

function LetterBatch({ open, memberIds, needWording, onClose, onDone }: { open: boolean; memberIds: string[]; needWording: boolean; onClose: () => void; onDone: () => void }) {
  const { data } = useQuery(settingsQuery);
  const [taetigkeit, setTaetigkeit] = useState<string | null>(null);
  const [signature, setSignature] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'mail' | null>(null);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<SendResult>();
  const wording = taetigkeit ?? data?.letterActivity ?? '';
  const sign = signature ?? data?.letterSignature ?? true;
  const blocked = needWording && !wording.trim();
  const close = () => { setTaetigkeit(null); setSignature(null); setError(undefined); setResult(undefined); onClose(); };
  const body = { memberIds, taetigkeit: wording.trim(), signature: sign };

  const make = async () => {
    setError(undefined);
    setBusy('pdf');
    try {
      await downloadPdf('/police-checks/letters.pdf', body);
      setTaetigkeit(null);
      setSignature(null);
      onDone();
    } catch (e) {
      setError(problemText(e));
    } finally {
      setBusy(null);
    }
  };

  /** The letter is not stored: the queue carries the wording, and the sheet is built when the mail goes out. */
  const mail = async () => {
    setError(undefined);
    setBusy('mail');
    try {
      const r = await api<SendResult>('/police-checks/letters/send', { method: 'POST', body });
      setResult(r);
      // Anyone left over still needs printing, so the picks stay until the sheet is closed.
      if (!r.toPrint.length) { setTaetigkeit(null); setSignature(null); }
    } catch (e) {
      setError(problemText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet title={`Bestätigungsschreiben für ${memberIds.length} ${memberIds.length === 1 ? 'Person' : 'Personen'}`} open={open} onClose={close} footer={
      <>
        <button className="btn" disabled={!!busy || blocked} onClick={() => void mail()}>{busy === 'mail' ? 'Einen Moment …' : 'Per E-Mail schicken'}</button>
        <button className="btn btn-primary" disabled={!!busy || blocked} onClick={() => void make()}>{busy === 'pdf' ? 'Einen Moment …' : 'PDF erzeugen'}</button>
      </>
    }>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {result && (
        <div className="alert alert-ok" role="status">
          {result.sent === 0 ? 'Nichts verschickt.' : `${result.sent} ${result.sent === 1 ? 'Schreiben ist' : 'Schreiben sind'} unterwegs.`}
          {result.alreadyQueued > 0 && ` ${result.alreadyQueued} ${result.alreadyQueued === 1 ? 'wartet' : 'warten'} schon in der Warteschlange.`}
          {result.toPrint.length > 0 && ` Für ${result.toPrint.length} ${result.toPrint.length === 1 ? 'Person' : 'Personen'} geht keine E-Mail — nimm für sie „PDF erzeugen“.`}
        </div>
      )}
      {result && result.toPrint.length > 0 && (
        <ul className="meta">{result.toPrint.map((t) => <li key={t.memberId}>{t.name} — {t.reason}</li>)}</ul>
      )}
      <Field label="Tätigkeit" id="pc-batch-taetigkeit" value={wording} placeholder="je Person aus ihren Gruppen"
        onChange={(e) => setTaetigkeit(e.target.value)}
        hint="Leer: jedes Schreiben nennt die Gruppen, die bei dieser Person ein Führungszeugnis verlangen. Ausgefüllt: derselbe Wortlaut für alle." />
      {needWording && !wording.trim() && <div className="alert alert-warn" role="status">Mindestens eine ausgewählte Person ist in keiner Gruppe, die ein Führungszeugnis verlangt. Für sie lässt sich die Tätigkeit nicht ableiten — schreib sie hier hinein.</div>}
      {data?.signatureStored
        ? <label className="check"><input type="checkbox" checked={sign} onChange={(e) => setSignature(e.target.checked)} /> Hinterlegte Unterschrift einsetzen</label>
        : <p className="meta">Unter <Link to="/einstellungen">Einstellungen → Verein</Link> kannst Du eine Unterschrift hinterlegen, die auf die Schreiben gedruckt wird.</p>}
      <p className="meta">„PDF erzeugen“ legt alle Schreiben in ein PDF, nach Postleitzahl sortiert — so passen sie der Reihe nach in die Umschläge. „Per E-Mail schicken“ schickt jeder Person ihres als Anhang; wer Briefe bevorzugt oder keine Adresse hat, wird Dir danach zum Drucken aufgezählt.</p>
      <p className="meta">Gespeichert wird kein Schreiben. Beim Versand entsteht es neu und trägt das Datum, an dem es rausgeht; im Kommunikationsprotokoll steht dafür, wer es bekommen hat.</p>
    </Sheet>
  );
}

/**
 * Everything that holds for every letter and every inspection. It sits here and not under Einstellungen because
 * that is where the fees and the ledger keep theirs: next to the work, not in a central drawer. The signature
 * itself is the exception — the donation receipts use the same one, so it stays with the club.
 */
export function PoliceCheckSettings({ me }: { me: Me }) {
  useTitle('Führungszeugnisse — Einstellungen');
  const qc = useQueryClient();
  const canWrite = me.permissions.proofs === 'write';
  /** The wording goes out under the club's letterhead and signature, so the server asks for `settings: write` too. */
  const canText = canWrite && me.permissions.settings === 'write';
  const { data } = useQuery(settingsQuery);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const shown = text ?? data?.letterTemplate ?? '';
  const warnings = letterWarnings(shown);

  const preview = async () => {
    setError(undefined);
    setPreviewing(true);
    try {
      await downloadPdf('/police-checks/sample-letter.pdf', {
        letterTemplate: shown,
        letterActivity: data?.letterActivity ?? '',
        signature: data?.letterSignature ?? false,
      });
    } catch (e) {
      setError(e instanceof ApiError ? problemText(e) : 'Das hat nicht geklappt.');
    } finally {
      setPreviewing(false);
    }
  };

  const put = async (body: Record<string, unknown>) => {
    setError(undefined);
    try {
      qc.setQueryData(settingsQuery.queryKey, await api<Settings>('/police-checks/settings', { method: 'PUT', body: { validYears: data!.validYears, ...body } }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? problemText(e) : 'Das hat nicht geklappt.');
      return false;
    }
  };

  if (!data) return <Layout canWrite={canWrite}><div className="skeleton" style={{ width: '40%' }} /></Layout>;

  return (
    <Layout canWrite={canWrite}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {saved && <div className="alert alert-ok" role="status">Gespeichert.</div>}

      <section aria-labelledby="pc-general">
        <h2 id="pc-general">Allgemein</h2>
        <dl className="facts">
          <dt>Gültigkeit</dt>
        <dd>
          <label className="check">
            <select className="select" style={{ width: 'auto' }} disabled={!canWrite} value={data.validYears} onChange={(e) => void put({ validYears: Number(e.target.value) })}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? 'Jahr' : 'Jahre'}</option>)}
            </select>
            ab Ausstellung
          </label>
          <p className="meta">Gilt für neue Einsichten; schon erfasste behalten ihr Datum.</p>
        </dd>

        <dt><label htmlFor="pc-activity">Tätigkeit im Schreiben</label></dt>
        <dd>
          <input id="pc-activity" aria-describedby="pc-activity-hint" className="input" style={{ maxWidth: '32rem' }} disabled={!canWrite} defaultValue={data.letterActivity} placeholder="je Person aus ihren Gruppen"
            onBlur={(e) => e.target.value.trim() !== data.letterActivity && void put({ letterActivity: e.target.value.trim() })} />
          <p className="hint" id="pc-activity-hint">Leer: jedes Schreiben nennt die Gruppen, die bei dieser Person ein Führungszeugnis verlangen. Ausgefüllt: derselbe Wortlaut für alle. Beim Erzeugen kannst Du es jedes Mal übergehen.</p>
        </dd>

        <dt>Unterschrift</dt>
        <dd>
          {data.signatureStored ? (
            <>
              <label className="check"><input type="checkbox" disabled={!canWrite} checked={data.letterSignature} onChange={(e) => void put({ letterSignature: e.target.checked })} /> Hinterlegte Unterschrift aufdrucken</label>
              <p className="meta">Die Unterschrift selbst liegt unter <Link to="/einstellungen">Einstellungen → Verein</Link>, weil auch die Zuwendungsbestätigungen sie benutzen.</p>
            </>
          ) : (
            <p className="meta">Noch keine hinterlegt. Unter <Link to="/einstellungen">Einstellungen → Verein</Link> kannst Du eine aufnehmen oder auf dem Schirm zeichnen.</p>
          )}
        </dd>
        </dl>
      </section>

      <section aria-labelledby="pc-text">
      <h2 id="pc-text">Text des Schreibens</h2>
      <p className="meta">Zwei Sätze tragen das Schreiben: ohne die Aufforderung nach § 30a Abs. 2 BZRG wird kein erweitertes Führungszeugnis ausgestellt, ohne den Verwendungszweck kostet es 13 €. Schreiben darfst Du trotzdem, was Du willst — manche Jugendämter geben einen eigenen Wortlaut vor.</p>
      {warnings.map((w) => <div key={w} className="alert alert-warn" role="status">{w}</div>)}
      <div className="field">
        <label htmlFor="pc-letter">Text</label>
        <textarea id="pc-letter" aria-describedby="pc-placeholders" className="textarea" style={{ minHeight: 360 }} disabled={!canText} value={shown} onChange={(e) => setText(e.target.value)} />
        <p className="hint" id="pc-placeholders">Platzhalter: {Object.entries(LETTER_PLACEHOLDERS).map(([k, v]) => `{{${k}}} — ${v}`).join(' · ')}.</p>
      </div>
      <p className="meta">Briefkopf, Anschrift, Datum, Überschrift, Unterschriftenzeile und Fußzeile stehen fest; hier steht nur der Fließtext dazwischen.</p>
      {canWrite && !canText && <p className="meta">Den Text ändern darf, wer auch die Vereinseinstellungen bearbeiten darf: Das Schreiben geht mit dem Briefkopf und der Unterschrift des Vereins hinaus.</p>}
      <div className="actions-row">
        {canText && <button className="btn btn-primary" disabled={!shown.trim() || shown === data.letterTemplate} onClick={async () => { if (await put({ letterTemplate: shown })) setText(null); }}>Text speichern</button>}
        <button type="button" className="btn" disabled={!shown.trim() || previewing} aria-busy={previewing} onClick={() => void preview()}>Muster-PDF</button>
        {canText && data.letterCustom && <button className="btn btn-ghost" onClick={async () => { if (await put({ letterTemplate: null })) setText(null); }}>Auf Standard zurücksetzen</button>}
      </div>
      </section>
    </Layout>
  );
}

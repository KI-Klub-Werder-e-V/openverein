import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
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

/** Extended police certificates (§ 72a SGB VIII): who needs one, who is missing, what falls due. */
export function PoliceChecks({ me }: { me: Me }) {
  useTitle('Führungszeugnisse');
  const canWrite = me.permissions.proofs === 'write';
  const [params, setParams] = useSearchParams();
  const status = (CHECK_STATUSES as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as CheckStatus) : null;
  const [openId, setOpenId] = useState<string | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [letterError, setLetterError] = useState<string>();
  const { data: rows, isPending } = useQuery({ queryKey: ['police-checks', 'list'], queryFn: () => api<PoliceCheckRow[]>('/police-checks') });
  const shown = rows?.filter((r) => !status || r.status === status);
  const count = (s: CheckStatus) => rows?.filter((r) => r.status === s).length ?? 0;
  const setStatus = (s: CheckStatus | null) => setParams(s ? { status: s } : {}, { replace: true });
  // Only people a group actually asks for: for anyone else the letter would claim an activity that is not there.
  const forLetters = shown?.filter((r) => r.memberId && r.requiredBy.length > 0) ?? [];

  return (
    <div className="page">
      <PageHead
        title="Führungszeugnisse"
        intro="Wer im Verein mit Kindern und Jugendlichen arbeitet, legt ein erweitertes Führungszeugnis vor (§ 72a SGB VIII). Gespeichert wird nur, dass und wann Du es eingesehen hast und ob ein Eintrag vorlag, nie eine Kopie."
      />
      <div className="toolbar">
        <div className="segmented checks-filter" role="group" aria-label="Status">
          <button aria-pressed={!status} onClick={() => setStatus(null)}>Alle</button>
          {CHECK_STATUSES.map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>{CHECK_STATUS_LABEL[s]} <span className="num">{count(s)}</span></button>)}
        </div>
        {canWrite && <ValidYears />}
        {canWrite && <button className="btn btn-ghost" onClick={() => setTextOpen(true)}>Text des Schreibens</button>}
        {canWrite && forLetters.length > 0 && (
          <button className="btn" onClick={() => {
            setLetterError(undefined);
            void downloadPdf('/police-checks/letters.pdf', { memberIds: forLetters.map((r) => r.memberId) }).catch((e: unknown) => setLetterError(problemText(e)));
          }}>Bestätigungsschreiben ({forLetters.length})</button>
        )}
      </div>
      {letterError && <div className="alert alert-error" role="alert">{letterError}</div>}
      <div className="table-wrap">
        {shown && shown.length === 0 ? (
          <div className="empty-state"><p>{EMPTY[status ?? 'all']}</p>{!status && me.permissions.groups !== 'none' && <Link className="btn" to="/gruppen">Zu den Gruppen</Link>}</div>
        ) : (
          <table className="table" aria-label="Führungszeugnisse">
            <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col" className="hide-sm">Nötig in</th><th scope="col" className="num hide-sm">Eingesehen</th><th scope="col" className="num">Fällig</th></tr></thead>
            <tbody>
              {isPending && <tr><td colSpan={5}><div className="skeleton" style={{ width: '40%' }} /></td></tr>}
              {shown?.map((r) => (
                <tr key={r.personId} data-href={r.memberId ? '' : undefined} tabIndex={r.memberId ? 0 : undefined} onClick={() => r.memberId && setOpenId(r.memberId)} onKeyDown={(e) => e.key === 'Enter' && r.memberId && setOpenId(r.memberId)}>
                  <td className="name">{r.name}</td>
                  <td><CheckStatusBadge status={r.status} /></td>
                  <td className="hide-sm muted">{r.requiredBy.join(', ') || 'keine Pflicht'}</td>
                  <td className="num hide-sm">{formatDate(r.inspectedOn) || '—'}</td>
                  <td className="num">{formatDate(r.validUntil) || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <MemberSheet id={openId} onClose={() => setOpenId(null)} canWrite={me.permissions.members === 'write'} permissions={me.permissions} />
      <LetterText open={textOpen} onClose={() => setTextOpen(false)} />
    </div>
  );
}

interface Settings { validYears: number; letterTemplate: string; letterCustom: boolean }
const settingsQuery = { queryKey: ['police-checks', 'settings'], queryFn: () => api<Settings>('/police-checks/settings') };

/** How long an inspection counts, in years from the issue date; applies to new inspections. */
function ValidYears() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery);
  if (!data) return null;
  return (
    <label className="check">
      Gültig für
      <select className="select" style={{ width: 'auto' }} value={data.validYears} onChange={async (e) => qc.setQueryData(settingsQuery.queryKey, await api('/police-checks/settings', { method: 'PUT', body: { validYears: Number(e.target.value) } }))}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? 'Jahr' : 'Jahre'}</option>)}
      </select>
      ab Ausstellung
    </label>
  );
}

/**
 * The wording of the confirmation letter. Two sentences carry the document: without the request under
 * § 30a Abs. 2 BZRG no certificate is issued, and without the purpose it costs 13 €. The club may still
 * write what it likes — some youth welfare offices prescribe their own wording — so this warns, never blocks.
 */
function LetterText({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const shown = text ?? data?.letterTemplate ?? '';
  const warnings = letterWarnings(shown);
  const save = async (template: string | null) => {
    setError(undefined);
    try {
      qc.setQueryData(settingsQuery.queryKey, await api<Settings>('/police-checks/settings', { method: 'PUT', body: { validYears: data!.validYears, letterTemplate: template } }));
      setText(null);
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? problemText(e) : 'Das hat nicht geklappt.');
    }
  };
  return (
    <Sheet title="Text des Bestätigungsschreibens" open={open} onClose={() => { setText(null); setError(undefined); onClose(); }} footer={
      <>
        {data?.letterCustom && <button className="btn btn-ghost" onClick={() => void save(null)}>Auf Standard zurücksetzen</button>}
        <button className="btn btn-primary" disabled={!data || !shown.trim()} onClick={() => void save(shown)}>Speichern</button>
      </>
    }>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {warnings.map((w) => <div key={w} className="alert alert-warn" role="status">{w}</div>)}
      <div className="field">
        <label htmlFor="pc-letter">Text</label>
        <textarea id="pc-letter" className="textarea" style={{ minHeight: 420 }} value={shown} onChange={(e) => setText(e.target.value)} />
        <p className="meta">Platzhalter: {Object.entries(LETTER_PLACEHOLDERS).map(([k, v]) => `{{${k}}} — ${v}`).join(' · ')}.</p>
      </div>
      <p className="meta">Briefkopf, Anschrift, Datum, Überschrift und die Unterschriftenzeilen stehen fest; hier steht nur der Fließtext dazwischen.</p>
    </Sheet>
  );
}

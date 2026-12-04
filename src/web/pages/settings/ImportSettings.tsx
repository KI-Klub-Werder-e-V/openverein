import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Me } from '../../../shared/auth.ts';
import { MANDATE_TARGETS, TARGETS, type MandateTarget, type Target } from '../../../shared/import.ts';
import { api, ApiError } from '../../lib/api.ts';
import { useTitle } from '../../lib/useTitle.ts';

interface Preview {
  headers: string[];
  mapping: Record<string, Target | MandateTarget | null>;
  unmapped: string[];
  rows: { line: number; action: 'create' | 'update' | 'skip' | 'error'; name: string; messages: string[] }[];
  counts: { create: number; update: number; skip: number; error: number };
  newGroups?: string[];
  planHash: string;
  alreadyImportedAt: string | null;
}
interface Run { id: string; kind: 'members' | 'mandates'; fileName: string | null; preset: string | null; counts: Record<string, number>; createdAt: string; rolledBackAt: string | null; rows?: Preview['rows'] }

/** Exports from easyVerein and Excel are often Windows-1252; UTF-8 is tried first and must decode cleanly. */
export async function readText(file: File) {
  const buf = await file.arrayBuffer();
  const b = new Uint8Array(buf.slice(0, 2));
  // Excel's "Unicode-Text" is UTF-16 with a byte-order mark.
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('windows-1252').decode(buf);
  }
}

const MATCH = { number: 'Mitgliedsnummer', email: 'E-Mail-Adresse', name_birth: 'Nachname und Geburtsdatum' } as const;

export function ImportSettings({ me }: { me: Me }) {
  useTitle('Import');
  const qc = useQueryClient();
  const [kind, setKind] = useState<'members' | 'mandates'>('members');
  const canWrite = me.permissions.imports === 'write' && me.permissions.members === 'write' && (kind === 'members' || me.permissions.sepa === 'write');
  const [source, setSource] = useState('Campai');
  const runs = useQuery({ queryKey: ['imports'], queryFn: () => api<Run[]>('/imports') });
  const [file, setFile] = useState<{ name: string; content: string }>();
  const [preset, setPreset] = useState<'easyverein' | 'generic'>('easyverein');
  const [matchKey, setMatchKey] = useState<keyof typeof MATCH>('number');
  const [mapping, setMapping] = useState<Record<string, Target | MandateTarget | null>>();
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [confirmRollback, setConfirmRollback] = useState<string | null>(null);

  const body = () => (kind === 'mandates' ? { fileName: file!.name, content: file!.content, source, mapping, planHash: preview?.planHash } : { fileName: file!.name, content: file!.content, preset, matchKey, mapping, planHash: preview?.planHash });
  const targets: Record<string, { label: string }> = kind === 'mandates' ? MANDATE_TARGETS : TARGETS;
  const switchKind = (k: typeof kind) => { setKind(k); setPreview(undefined); setMapping(undefined); setDone(undefined); setReport([]); };
  const [report, setReport] = useState<Preview['rows']>([]);
  // Any change after a dry run invalidates it: the import must run on exactly what was shown.
  const invalidate = () => setPreview(undefined);
  const fail = (err: unknown) => setError(err instanceof ApiError ? [err.problem.title, err.problem.detail].filter(Boolean).join(' ') : 'Das hat nicht geklappt.');

  async function run(dry: boolean) {
    setBusy(true);
    setError(undefined);
    try {
      if (dry) {
        const p = await api<Preview>(`/imports/${kind}/preview`, { method: 'POST', body: body() });
        setPreview(p);
        setMapping(p.mapping);
        setHeaders(p.headers);
      } else {
        const r = await api<Run>(`/imports/${kind}`, { method: 'POST', body: body() });
        setDone(kind === 'mandates'
          ? `Übernommen: ${r.counts.create ?? 0} Mandate, ${r.counts.update ?? 0} Debitornummern ohne Mandat, ${r.counts.error ?? 0} Zeilen mit Fehlern übersprungen.`
          : `Importiert: ${r.counts.create ?? 0} neu, ${r.counts.update ?? 0} aktualisiert, ${r.counts.error ?? 0} Zeilen mit Fehlern übersprungen.`);
        setReport(r.rows ?? []);
        setPreview(undefined);
        setFile(undefined);
        setMapping(undefined);
        await Promise.all([qc.invalidateQueries({ queryKey: ['imports'] }), qc.invalidateQueries({ queryKey: ['members'] }), qc.invalidateQueries({ queryKey: ['groups'] })]);
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }
  async function rollback(id: string) {
    setError(undefined);
    try {
      await api(`/imports/${id}/rollback`, { method: 'POST' });
      await Promise.all([qc.invalidateQueries({ queryKey: ['imports'] }), qc.invalidateQueries({ queryKey: ['members'] }), qc.invalidateQueries({ queryKey: ['groups'] })]);
    } catch (err) {
      fail(err);
    }
  }

  const problems = preview?.rows.filter((r) => r.action !== 'create' && r.action !== 'update' || r.messages.length) ?? [];
  return (
    <>
      <section aria-labelledby="imp">
        <h2 id="imp" style={{ marginBottom: 'var(--s-2)' }}>Daten übernehmen</h2>
        <div className="segmented" role="group" aria-label="Was übernehmen" style={{ marginBottom: 'var(--s-3)' }}>
          <button type="button" aria-pressed={kind === 'members'} onClick={() => switchKind('members')}>Mitglieder</button>
          <button type="button" aria-pressed={kind === 'mandates'} onClick={() => switchKind('mandates')}>Debitoren und Mandate</button>
        </div>
        <p className="muted" style={{ marginBottom: 'var(--s-4)', maxWidth: '70ch' }}>
          {kind === 'members'
            ? 'Aus easyVerein: Mitglieder → Import/Export → „Mitgliederdaten aller Tabelleneinträge exportieren“ als CSV. Andere Programme gehen auch, solange es eine CSV-Datei mit Kopfzeile ist.'
            : 'Nach den Mitgliedern: eine CSV mit Mitglieds- oder Debitornummer je Zahler:in, dazu IBAN, Mandatsreferenz und Unterschriftsdatum. Debitornummern und Mandatsreferenzen bleiben genau so, wie sie sind; bereits genutzte Mandate laufen als Folgelastschrift weiter, ohne neues Mandat. Vorhandene Mandate werden nie ersetzt.'}
          {' '}Erst kommt ein Probelauf; geschrieben wird nur, was Du dann bestätigst.
        </p>
        {done && <div className="alert alert-ok" role="status">{done}</div>}
        {report.length > 0 && (
          <ul className="timeline" aria-label="Bericht" style={{ maxWidth: 720, marginBottom: 'var(--s-4)' }}>
            {report.map((r) => <li key={r.line} style={{ gridTemplateColumns: 'auto 1fr' }}><span className="meta num">Zeile {r.line}</span><span><span className="name">{r.name}</span><div className="meta">{r.messages.join(' ')}</div></span></li>)}
          </ul>
        )}
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {canWrite && (
          <div className="inline-form" style={{ maxWidth: 720 }}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="imp-file">CSV-Datei</label>
                <input id="imp-file" type="file" accept=".csv,text/csv" className="input" onChange={async (e) => { const f = e.target.files?.[0]; setPreview(undefined); setMapping(undefined); setDone(undefined); setFile(f ? { name: f.name, content: await readText(f) } : undefined); }} />
              </div>
              {kind === 'members' ? (
                <div className="field">
                  <label htmlFor="imp-preset">Herkunft</label>
                  <select id="imp-preset" className="select" value={preset} onChange={(e) => { setPreset(e.target.value as typeof preset); invalidate(); }}>
                    <option value="easyverein">easyVerein</option>
                    <option value="generic">Andere Tabelle</option>
                  </select>
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="imp-source">Bisheriges Programm</label>
                  <input id="imp-source" className="input" value={source} maxLength={40} onChange={(e) => { setSource(e.target.value); invalidate(); }} aria-describedby="imp-source-hint" />
                  <span className="hint" id="imp-source-hint">Steht an jedem Mandat als „übernommen aus …“.</span>
                </div>
              )}
            </div>
            {kind === 'members' && <div className="field">
              <label htmlFor="imp-match">Vorhandene Mitglieder erkennen an</label>
              <select id="imp-match" className="select" value={matchKey} onChange={(e) => { setMatchKey(e.target.value as keyof typeof MATCH); invalidate(); }}>
                {Object.entries(MATCH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>}
            <div className="actions-row" style={{ marginTop: 0 }}>
              <button className="btn btn-primary" disabled={!file || busy} aria-busy={busy} onClick={() => void run(true)}>{preview ? 'Probelauf wiederholen' : 'Probelauf'}</button>
            </div>
          </div>
        )}
      </section>

      {mapping && (
        <section className="section" aria-labelledby="map">
          <h2 id="map">Spalten</h2>
          <p className="muted" style={{ marginBottom: 'var(--s-3)' }}>Erkannte Spalten sind zugeordnet. Prüf sie und wiederhole den Probelauf, wenn Du etwas änderst.</p>
          <div className="table-wrap" style={{ maxWidth: 720 }}>
            <table className="table" aria-label="Spaltenzuordnung">
              <thead><tr><th scope="col">Spalte in der Datei</th><th scope="col">wird zu</th></tr></thead>
              <tbody>
                {headers.map((h) => (
                  <tr key={h}>
                    <td>{h}</td>
                    <td>
                      <select className="select" aria-label={`Ziel für ${h}`} value={mapping[h] ?? ''} onChange={(e) => { setMapping({ ...mapping, [h]: (e.target.value || null) as Target | MandateTarget | null }); invalidate(); }}>
                        <option value="">nicht übernehmen</option>
                        {Object.entries(targets).map(([t, v]) => <option key={t} value={t}>{v.label}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!preview && <div className="actions-row"><button className="btn btn-primary" disabled={busy} onClick={() => void run(true)}>Probelauf mit dieser Zuordnung</button></div>}
          {preview && (<>
          <h2 style={{ marginTop: 'var(--s-6)' }}>Probelauf</h2>
          {preview.alreadyImportedAt && <div className="alert alert-warn" role="status">Diese Datei wurde am {new Date(preview.alreadyImportedAt).toLocaleString('de-DE')} schon importiert. Ein zweiter Lauf aktualisiert nur, was sich geändert hat.</div>}
          <dl className="figures" style={{ marginTop: 'var(--s-3)' }}>
            <div><dt>{kind === 'mandates' ? 'Mandate' : 'neu'}</dt><dd>{preview.counts.create}</dd></div>
            <div><dt>{kind === 'mandates' ? 'nur Debitornummer' : 'aktualisiert'}</dt><dd>{preview.counts.update}</dd></div>
            <div><dt>übersprungen</dt><dd>{preview.counts.skip}</dd></div>
            <div><dt>mit Fehlern</dt><dd>{preview.counts.error}</dd></div>
          </dl>
          {!!preview.newGroups?.length && <p style={{ marginTop: "var(--s-4)" }}>Neue Gruppen: {preview.newGroups.join(', ')}</p>}
          {problems.length > 0 && (
            <ul className="timeline" aria-label="Hinweise je Zeile" style={{ maxWidth: 720 }}>
              {problems.map((r) => (
                <li key={r.line} style={{ gridTemplateColumns: 'auto 1fr' }}>
                  <span className="meta num">Zeile {r.line}</span>
                  <span><span className="name">{r.name}</span> <span className="status" data-s={r.action === 'error' ? 'rejected' : 'future'}>{r.action === 'error' ? 'Fehler' : r.action === 'skip' ? 'übersprungen' : 'Hinweis'}</span><div className="meta">{r.messages.join(' ')}</div></span>
                </li>
              ))}
            </ul>
          )}
          <div className="actions-row">
            <button className="btn btn-primary" disabled={busy || preview.counts.create + preview.counts.update === 0} aria-busy={busy} onClick={() => void run(false)}>{kind === 'mandates' ? `${preview.counts.create + preview.counts.update} Zeilen übernehmen` : `${preview.counts.create + preview.counts.update} Mitglieder importieren`}</button>
          </div>
          </>)}
        </section>
      )}

      <section className="section" aria-labelledby="runs">
        <h2 id="runs">Bisherige Importe</h2>
        {runs.data?.length === 0 && <p className="muted">Noch keine.</p>}
        <ul className="timeline" style={{ maxWidth: 720 }}>
          {runs.data?.map((r) => (
            <li key={r.id} style={{ gridTemplateColumns: '1fr auto' }}>
              <span>{r.fileName ?? 'Import'} <span className="meta">· {r.kind === 'mandates' ? `Mandate aus ${r.preset ?? 'Import'}` : 'Mitglieder'} · {new Date(r.createdAt).toLocaleString('de-DE')} · {r.kind === 'mandates' ? `${r.counts.create ?? 0} Mandate, ${r.counts.update ?? 0} nur Debitornummer` : `${r.counts.create ?? 0} neu, ${r.counts.update ?? 0} aktualisiert`}</span>{r.rolledBackAt && <span className="pill" style={{ marginLeft: 8 }}>zurückgenommen</span>}</span>
              {canWrite && !r.rolledBackAt && (confirmRollback === r.id
                ? <span className="actions-inline"><span className="meta">{r.kind === 'mandates' ? 'Übernommene Mandate löschen? Debitornummern bleiben.' : 'Neu angelegte Mitglieder löschen?'}</span><button className="btn btn-danger" onClick={() => { setConfirmRollback(null); void rollback(r.id); }}>Ja</button><button className="btn btn-ghost" onClick={() => setConfirmRollback(null)}>Nein</button></span>
                : <button className="btn btn-ghost" onClick={() => setConfirmRollback(r.id)}>Zurücknehmen</button>)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

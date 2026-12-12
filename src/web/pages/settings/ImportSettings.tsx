import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Me } from '../../../shared/auth.ts';
import { MANDATE_TARGETS, PRESETS, TARGETS, type CustomTarget, type MandateTarget, type Preset, type Target } from '../../../shared/import.ts';
import { readXlsx, toCsv } from '../../../shared/xlsx.ts';
import { useCustomFields } from '../../components/CustomFields.tsx';
import { api, ApiError } from '../../lib/api.ts';
import { useTitle } from '../../lib/useTitle.ts';

/** Ziel einer Spalte: ein festes Feld oder ein eigenes Feld des Vereins. */
type ColumnTarget = Target | MandateTarget | CustomTarget;

interface Preview {
  headers: string[];
  mapping: Record<string, ColumnTarget | null>;
  unmapped: string[];
  rows: { line: number; action: 'create' | 'update' | 'skip' | 'error'; name: string; messages: string[] }[];
  counts: { create: number; update: number; skip: number; error: number };
  newGroups?: { name: string; kind: 'division' | 'segment' | 'team' }[];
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

/** CSV as text; XLSX (Campai's default export) read in the browser and sent as CSV, the form the API takes. */
export async function readImportFile(file: File) {
  return /\.xlsx$/i.test(file.name) ? toCsv(await readXlsx(await file.arrayBuffer())) : readText(file);
}

const KIND_LABEL = { division: 'Abteilung', segment: 'Segment', team: 'Gruppe' } as const;
const PRESET_HINT: Record<Preset, string> = {
  campai: 'Erkennt die Spalten des Campai-Exports (englisch und deutsch). Tags werden Segment-Gruppen, Abteilungen Abteilungen.',
  easyverein: 'Mitglieder → Import/Export → „Mitgliederdaten aller Tabelleneinträge exportieren“ als CSV.',
  generic: 'Jede CSV- oder XLSX-Tabelle mit Kopfzeile. Du ordnest die Spalten im Probelauf zu.',
};

/** Which Campai exports a club needs, in the order it imports them (CRM-12 export dialog: all properties, CSV or XLSX). */
function CampaiChecklist() {
  return (
    <aside className="campai-guide" aria-labelledby="campai-guide-h">
      <h3 id="campai-guide-h">Das brauchst Du aus Campai</h3>
      <ol>
        <li><strong>Mitglieder</strong> Personen → Mitglieder, alle auswählen, „Exportieren“: XLSX oder CSV, alle Eigenschaften. Hier unter „Mitglieder“.</li>
        <li><strong>Weitere Kontakte</strong> Sponsoren, Kunden, Adressen genauso aus Personen → Kontakte. Ohne Eintrittsdatum werden sie Kontakte ohne Mitgliedschaft.</li>
        <li><strong>Debitoren mit Mandat</strong> nur wenn jemand für andere zahlt: unter „Debitoren und Mandate“.</li>
        <li><strong>Abos und offene Posten</strong> als Liste exportieren; sie gehen in den Abnahmebericht.</li>
        <li><strong>Termine</strong> als ICS-Abo oder CSV-Liste: Termine → Kalender → importieren.</li>
        <li><strong>Buchhaltung</strong> Kontenrahmen und DATEV-Buchungsstapel: Buchhaltung → Import.</li>
      </ol>
      <p className="meta">Erst kommt ein Probelauf. Jeder Import lässt sich zurücknehmen, solange nichts darauf aufbaut.</p>
    </aside>
  );
}

const MATCH = { number: 'Mitgliedsnummer', email: 'E-Mail-Adresse', name_birth: 'Nachname und Geburtsdatum' } as const;

export function ImportSettings({ me }: { me: Me }) {
  useTitle('Import');
  const qc = useQueryClient();
  const [kind, setKind] = useState<'members' | 'mandates' | 'report'>('members');
  const canWrite = me.permissions.imports === 'write' && me.permissions.members === 'write' && (kind === 'members' || me.permissions.sepa === 'write');
  const [source, setSource] = useState('Campai');
  const runs = useQuery({ queryKey: ['imports'], queryFn: () => api<Run[]>('/imports') });
  const fields = useCustomFields();
  const [file, setFile] = useState<{ name: string; content: string }>();
  const [preset, setPreset] = useState<Preset>('campai');
  const [matchKey, setMatchKey] = useState<keyof typeof MATCH>('number');
  const [mapping, setMapping] = useState<Record<string, ColumnTarget | null>>();
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [confirmRollback, setConfirmRollback] = useState<string | null>(null);

  const body = () => (kind === 'mandates' ? { fileName: file!.name, content: file!.content, source, mapping, planHash: preview?.planHash } : { fileName: file!.name, content: file!.content, preset, matchKey, mapping, planHash: preview?.planHash });
  const targets: Record<string, { label: string }> = kind === 'mandates' ? MANDATE_TARGETS : TARGETS;
  // Eigene Felder sind Importziele (`custom:<id>`). Sie stehen hier, weil kein Spaltenname auf sie passen muss:
  // „Abteilung“ etwa erkennt der Vorschlag als Abteilungen, nicht als gleichnamiges eigenes Feld.
  const customTargets = kind === 'members' ? (fields.data ?? []).filter((f) => !f.archived) : [];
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
          <button type="button" aria-pressed={kind === 'report'} onClick={() => switchKind('report')}>Abnahmebericht</button>
        </div>
        {kind === 'report' ? <CampaiReport me={me} /> : (<>
        <p className="muted" style={{ marginBottom: 'var(--s-4)', maxWidth: '70ch' }}>
          {kind === 'members'
            ? 'Mitglieder und Kontakte aus Deinem bisherigen Programm, als CSV- oder XLSX-Datei mit Kopfzeile.'
            : 'Nach den Mitgliedern: eine Datei mit Mitglieds- oder Debitornummer je Zahler:in, dazu IBAN, Mandatsreferenz und Unterschriftsdatum, zum Beispiel der Debitoren-Export aus Campai. Debitornummern und Mandatsreferenzen bleiben genau so, wie sie sind; bereits genutzte Mandate laufen als Folgelastschrift weiter, ohne neues Mandat. Vorhandene Mandate werden nie ersetzt.'}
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
          <div className="campai-import">
          <div className="inline-form" style={{ maxWidth: 720 }}>
            {kind === 'members' && (
              <fieldset className="choice">
                <legend>Herkunft</legend>
                {(Object.keys(PRESETS) as Preset[]).map((p) => (
                  <label key={p}><input type="radio" name="imp-preset" value={p} checked={preset === p} onChange={() => { setPreset(p); invalidate(); }} /><span className="o">{p === 'generic' ? 'Andere Tabelle' : PRESETS[p]}</span><span className="d">{PRESET_HINT[p]}</span></label>
                ))}
              </fieldset>
            )}
            <div className="form-row">
              <div className="field">
                <label htmlFor="imp-file">CSV- oder XLSX-Datei</label>
                <input id="imp-file" type="file" accept=".csv,.xlsx,text/csv" className="input" onChange={async (e) => { const f = e.target.files?.[0]; setPreview(undefined); setMapping(undefined); setDone(undefined); setError(undefined); try { setFile(f ? { name: f.name, content: await readImportFile(f) } : undefined); } catch (err) { setFile(undefined); setError((err as Error).message); } }} />
              </div>
              {kind === 'mandates' && (
                <div className="field">
                  <label htmlFor="imp-source">Bisheriges Programm</label>
                  <input id="imp-source" className="input" value={source} maxLength={40} onChange={(e) => { setSource(e.target.value); invalidate(); }} aria-describedby="imp-source-hint" />
                  <span className="hint" id="imp-source-hint">Steht an jedem Mandat als „übernommen aus …“.</span>
                </div>
              )}
            </div>
            {kind === 'members' && <div className="field">
              <label htmlFor="imp-match">Vorhandene Mitglieder erkennen an</label>
              <select id="imp-match" className="select" value={matchKey} onChange={(e) => { setMatchKey(e.target.value as keyof typeof MATCH); invalidate(); }} aria-describedby="imp-match-hint">
                {Object.entries(MATCH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <span className="hint" id="imp-match-hint">Wer schon einmal aus demselben Programm übernommen wurde, wird zuerst an seiner ID von dort erkannt.</span>
            </div>}
            <div className="actions-row" style={{ marginTop: 0 }}>
              <button className="btn btn-primary" disabled={!file || busy} aria-busy={busy} onClick={() => void run(true)}>{preview ? 'Probelauf wiederholen' : 'Probelauf'}</button>
            </div>
          </div>
          {(kind === 'mandates' || preset === 'campai') && <CampaiChecklist />}
          </div>
        )}
        </>)}
      </section>

      {mapping && (
        <section className="section" aria-labelledby="map">
          <h2 id="map">Spalten</h2>
          <p className="muted" style={{ marginBottom: 'var(--s-3)' }}>Erkannte Spalten sind zugeordnet. Prüf sie und wiederhole den Probelauf, wenn Du etwas änderst.{!!customTargets.length && ' Unter „Eigene Felder“ stehen auch die Felder, die Du selbst angelegt hast.'}</p>
          <div className="table-wrap" style={{ maxWidth: 720 }}>
            <table className="table" aria-label="Spaltenzuordnung">
              <thead><tr><th scope="col">Spalte in der Datei</th><th scope="col">wird zu</th></tr></thead>
              <tbody>
                {headers.map((h) => (
                  <tr key={h}>
                    <td>{h}</td>
                    <td>
                      <select className="select" aria-label={`Ziel für ${h}`} value={mapping[h] ?? ''} onChange={(e) => { setMapping({ ...mapping, [h]: (e.target.value || null) as ColumnTarget | null }); invalidate(); }}>
                        <option value="">nicht übernehmen</option>
                        {Object.entries(targets).map(([t, v]) => <option key={t} value={t}>{v.label}</option>)}
                        {!!customTargets.length && (
                          <optgroup label="Eigene Felder">
                            {customTargets.map((f) => <option key={f.id} value={`custom:${f.id}`}>{f.label}</option>)}
                          </optgroup>
                        )}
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
          {!!preview.newGroups?.length && <p style={{ marginTop: 'var(--s-4)' }}>Neue Gruppen: {preview.newGroups.map((g) => `${g.name} (${KIND_LABEL[g.kind]})`).join(', ')}</p>}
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
              <span>{r.fileName ?? 'Import'} <span className="meta">· {r.kind === 'mandates' ? `Mandate aus ${r.preset ?? 'Import'}` : `Mitglieder${r.preset && r.preset !== 'generic' ? ` aus ${PRESETS[r.preset as Preset] ?? r.preset}` : ''}`} · {new Date(r.createdAt).toLocaleString('de-DE')} · {r.kind === 'mandates' ? `${r.counts.create ?? 0} Mandate, ${r.counts.update ?? 0} nur Debitornummer` : `${r.counts.create ?? 0} neu, ${r.counts.update ?? 0} aktualisiert`}</span>{r.rolledBackAt && <span className="pill" style={{ marginLeft: 8 }}>zurückgenommen</span>}</span>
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

interface ReportLine { key: string; label: string; campaiCount: number; ovCount: number; campaiCents: number | null; ovCents: number | null; missing: string[]; note: string | null }
const REPORT_FILES = [
  ['members', 'Mitglieder und Kontakte'],
  ['mandates', 'Debitoren und Mandate'],
  ['subscriptions', 'Abos'],
  ['openItems', 'Offene Posten'],
] as const;
const euro = (c: number) => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

/** M11 acceptance: Campai's control sums next to OpenVerein's, printable with signature lines. Writes nothing. */
function CampaiReport({ me }: { me: Me }) {
  const [files, setFiles] = useState<Partial<Record<(typeof REPORT_FILES)[number][0], { fileName: string; content: string }>>>({});
  const [result, setResult] = useState<{ today: string; files: string[]; lines: ReportLine[] }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const allowed = me.permissions.imports !== 'none' && me.permissions.members !== 'none';

  async function build() {
    setBusy(true);
    setError(undefined);
    try {
      setResult(await api('/imports/campai/report', { method: 'POST', body: files }));
    } catch (err) {
      setError(err instanceof ApiError ? [err.problem.title, err.problem.detail].filter(Boolean).join(' ') : 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }
  if (!allowed) return <p className="muted">Den Abnahmebericht sehen nur Leute, die Importe und alle Mitglieder sehen dürfen.</p>;
  return (
    <div className="campai-report">
      <p className="muted" style={{ marginBottom: 'var(--s-4)', maxWidth: '70ch' }}>
        Lade dieselben Exporte aus Campai hoch, die Du importiert hast. Der Bericht zählt sie und legt die Zahlen aus OpenVerein daneben. Er schreibt nichts. Stimmen die Summen, unterschreiben Kassenwart und Vorstand den ausgedruckten Bericht.
      </p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="inline-form report-files" style={{ maxWidth: 720 }}>
        <div className="form-row">
          {REPORT_FILES.map(([key, label]) => (
            <div className="field" key={key}>
              <label htmlFor={`rep-${key}`}>{label}</label>
              <input id={`rep-${key}`} type="file" accept=".csv,.xlsx,text/csv" className="input" onChange={async (e) => {
                const f = e.target.files?.[0];
                setResult(undefined);
                try {
                  const next = { ...files };
                  if (f) next[key] = { fileName: f.name, content: await readImportFile(f) };
                  else delete next[key];
                  setFiles(next);
                } catch (err) { setError((err as Error).message); }
              }} />
            </div>
          ))}
        </div>
        <div className="actions-row" style={{ marginTop: 0 }}>
          <button className="btn btn-primary" disabled={busy || !Object.keys(files).length} aria-busy={busy} onClick={() => void build()}>Bericht erstellen</button>
        </div>
      </div>
      {result && (
        <section className="section report-sheet" aria-labelledby="rep-h">
          <div className="section-head">
            <h2 id="rep-h">Abnahmebericht Campai → OpenVerein</h2>
            <button className="btn btn-ghost no-print" onClick={() => window.print()}>Drucken</button>
          </div>
          <p className="meta">Stand {new Date(`${result.today}T12:00:00`).toLocaleDateString('de-DE')}{result.files.length ? ` · Dateien: ${result.files.join(', ')}` : ''}</p>
          <div className="table-wrap">
            <table className="table" aria-label="Kontrollsummen">
              <thead><tr><th scope="col">Bereich</th><th scope="col" className="num">Campai</th><th scope="col" className="num">OpenVerein</th><th scope="col" className="num">Differenz</th></tr></thead>
              <tbody>
                {result.lines.map((l) => {
                  const diff = l.campaiCount - l.ovCount;
                  const centsDiff = l.campaiCents !== null && l.ovCents !== null ? l.campaiCents - l.ovCents : null;
                  return (
                    <tr key={l.key} data-ok={diff === 0 && !centsDiff ? 'true' : 'false'}>
                      <th scope="row">
                        {l.label}
                        {l.note && <div className="meta">{l.note}</div>}
                        {l.missing.length > 0 && <details className="report-missing"><summary>{l.missing.length === 50 ? 'Erste 50' : l.missing.length} nicht in OpenVerein</summary><p className="meta">{l.missing.join(', ')}</p></details>}
                      </th>
                      <td className="num" data-label="Campai">{l.campaiCount}{l.campaiCents !== null && <div className="meta">{euro(l.campaiCents)}</div>}</td>
                      <td className="num" data-label="OpenVerein">{l.ovCount}{l.ovCents !== null && <div className="meta">{euro(l.ovCents)}</div>}</td>
                      <td className="num" data-label="Differenz"><strong>{diff === 0 ? 'stimmt' : diff > 0 ? `${diff} fehlen` : `${-diff} mehr`}</strong>{centsDiff ? <div className="meta">{euro(centsDiff)}</div> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="report-sign">
            <p>Kassenwart:in<span>Datum, Unterschrift</span></p>
            <p>Vorstand<span>Datum, Unterschrift</span></p>
          </div>
        </section>
      )}
    </div>
  );
}

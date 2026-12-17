import { Fragment } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { InstanceVersion, LatestRelease } from '../../../shared/system.ts';
import { api, ApiError } from '../../lib/api.ts';
import { useTitle } from '../../lib/useTitle.ts';

/** Release notes as plain headings, lists and paragraphs. Links and emphasis become text: the full notes are one click away. */
function Notes({ text }: { text: string }) {
  const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '');
  // GitHub's editor writes \r\n; "#200" at the start of a line is an issue, not a heading.
  return text.replace(/\r\n?/g, '\n').split(/\n{2,}|\n(?=#+ )|(?<=^#+ .*)\n/m).map((b) => b.trim()).filter(Boolean).map((block, i) => {
    if (/^#+ /.test(block)) return <h4 key={i}>{plain(block.replace(/^#+ /, ''))}</h4>;
    if (/^[-*] /.test(block)) return <ul key={i}>{block.split(/\n(?=\s*[-*] )/).map((li, k) => <li key={k}>{plain(li.replace(/^\s*[-*] /, ''))}</li>)}</ul>;
    return <p key={i}>{plain(block)}</p>;
  });
}

const day = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Which version runs here, and whether a newer one exists. Updating stays on the server. */
export function InstanceInfo() {
  useTitle('Info');
  const v = useQuery({ queryKey: ['instance-version'], queryFn: () => api<InstanceVersion>('/system/version') });
  // Asks GitHub only when the button is pressed.
  const check = useQuery({ queryKey: ['latest-release'], queryFn: () => api<LatestRelease>('/system/latest-release'), enabled: false, retry: false });
  const r = check.data;
  return (
    <section aria-labelledby="info-title">
      <h2 id="info-title" style={{ marginBottom: 'var(--s-4)' }}>Info</h2>
      {v.error && <div className="alert alert-error" role="alert">{v.error instanceof ApiError ? v.error.problem.title : 'Nicht verfügbar.'}</div>}
      {v.data && (
        <dl className="facts">
          <dt>Installierte Version</dt><dd className="num">{v.data.version}</dd>
          <dt>Letztes Update</dt><dd className="num">{v.data.updatedAt ? day(v.data.updatedAt) : 'unbekannt'}</dd>
        </dl>
      )}
      <div className="actions-row">
        <button className="btn" aria-busy={check.isFetching} disabled={check.isFetching} onClick={() => void check.refetch()}>{check.isFetching ? 'Prüfe …' : 'Auf Updates prüfen'}</button>
      </div>
      <p className="meta" style={{ marginTop: 'var(--s-2)', maxWidth: '72ch' }}>Fragt auf GitHub nach der neuesten veröffentlichten Version. Daten Deines Vereins werden dabei nicht übertragen.</p>
      <div className="release">
        {check.error && !check.isFetching ? (
          <div className="alert alert-error" role="alert">{check.error instanceof ApiError ? [check.error.problem.title, check.error.problem.detail].filter(Boolean).join(' ') : 'Das hat nicht geklappt.'}</div>
        ) : r && !r.newer ? (
          <div className="alert alert-ok" role="status">Du nutzt die neueste veröffentlichte Version.</div>
        ) : r && (
          <Fragment>
            <div role="status"><h3>Version {r.version} ist verfügbar</h3></div>
            <p className="muted">Veröffentlicht am {day(r.publishedAt)}.</p>
            {v.data && (v.data.updateCommand ? (
              <>
                <p>Das Update startest Du auf dem Server, im Ordner der Installation. Der Befehl legt vorher eine Sicherung an:</p>
                <pre className="agents-code"><code>{v.data.updateCommand}</code></pre>
              </>
            ) : <p>Das Update spielt der Betreiber Deiner Installation ein.</p>)}
            <details className="release-notes">
              <summary>Änderungen anzeigen</summary>
              <Notes text={r.notes} />
              <p><a href={r.url} target="_blank" rel="noreferrer">Auf GitHub ansehen</a></p>
            </details>
          </Fragment>
        )}
      </div>
    </section>
  );
}

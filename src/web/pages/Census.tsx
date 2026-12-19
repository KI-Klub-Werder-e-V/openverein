import { SortTable, SortHead, SortedRows } from '../components/SortTable.tsx';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Link, NavLink, useSearchParams } from 'react-router';
import { MembersNav } from '../components/MemberFilters.tsx';
import { PageHead } from '../components/PageHead.tsx';
import { api, ApiError } from '../lib/api.ts';
import { useTitle } from '../lib/useTitle.ts';

type Gender = 'female' | 'male' | 'diverse' | 'unknown';
interface Row { groupId: string | null; name: string; counts: Record<string, Record<Gender, number>>; noBirthDate: number; total: number }
interface Census { year: number; date: string; brackets: string[]; rows: Row[] }

/** Shared tabs of the member reports. */
export function ReportsNav() {
  return (
    <>
      <MembersNav />
      <nav className="subnav" aria-label="Auswertungen">
        <NavLink to="/mitglieder/bestandserhebung" end>Bestandserhebung</NavLink>
        <NavLink to="/mitglieder/ehrungen" end>Ehrungen</NavLink>
        <NavLink to="/mitglieder/arbeitsstunden" end>Arbeitsstunden</NavLink>
      </nav>
    </>
  );
}

const SHORT: Record<Gender, string> = { female: 'w', male: 'm', diverse: 'd', unknown: 'o.A.' };

/** Annual census for the sports federation (LSB/DOSB): members on 1 January by age bracket and gender. */
export function Census() {
  useTitle('Bestandserhebung');
  const [params, setParams] = useSearchParams();
  const thisYear = new Date().getFullYear();
  const year = Number(params.get('jahr') ?? thisYear);
  const years = new Set([thisYear + 1, thisYear, thisYear - 1, thisYear - 2]);
  if (Number.isInteger(year) && year >= 2000 && year <= 2100) years.add(year);
  const blsv = params.get('meldestelle') === 'blsv';
  const download = useMutation({
    mutationFn: async (year: number) => {
      const file = await api<Blob>(`/reports/census/blsv.xlsx?year=${year}`, { responseType: 'blob' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `BLSV-${year}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  const problem = download.error instanceof ApiError && download.variables === year ? download.error.problem : null;
  const select = (year: string, blsv: boolean) => {
    download.reset();
    setParams({ jahr: year, ...(blsv && { meldestelle: 'blsv' }) }, { replace: true });
  };
  const census = useQuery({ queryKey: ['census', year], queryFn: () => api<Census>(`/reports/census?year=${year}`), retry: false });

  return (
    <div className="page">
      <PageHead
        title="Bestandserhebung"
        intro={`Mitglieder am 1. Januar ${year} nach Altersgruppe und Geschlecht, für die Meldung an Landessportbund und Fachverbände. Das Alter ist ${year} minus Geburtsjahr.`}
      />
      <ReportsNav />
      <div className="toolbar">
        <select className="select" aria-label="Jahr" value={year} disabled={download.isPending} onChange={(e) => select(e.target.value, blsv)}>
          {[...years].map((y) => <option key={y} value={y}>Stichtag 1.1.{y}</option>)}
        </select>
        <label>Meldestelle{' '}
          <select className="select" value={blsv ? 'blsv' : 'lsb'} disabled={download.isPending} onChange={(e) => select(String(year), e.target.value === 'blsv')}>
            <option value="lsb">LSB / DOSB (Statistik)</option>
            <option value="blsv">BLSV (Bayern)</option>
          </select>
        </label>
        {blsv ? (
          <button className="btn" disabled={download.isPending || !census.data} onClick={() => download.mutate(year)}>
            <Download size={16} aria-hidden /> {download.isPending ? 'Wird erstellt …' : 'Excel (.xlsx)'}
          </button>
        ) : <a className="btn" href={`/api/v1/reports/census.csv?year=${year}`} download><Download size={16} aria-hidden /> CSV</a>}
      </div>
      {blsv && (
        <p>Die Excel-Datei enthält Namen, Geschlecht, Geburtsdatum und die Spartennummern aller am Stichtag gültigen <Link to="/gruppen">Gruppen</Link>. Hinterlege dort mindestens eine Spartennummer je Mitglied. Gleiche Nummern zählen nur einmal. Anonymisierte Personen fehlen in der Datei.</p>
      )}
      {blsv && download.isError && !problem && <div className="alert alert-error" role="alert">Der Download ist fehlgeschlagen. Bitte versuche es erneut.</div>}
      {blsv && problem && (
        <div className="alert alert-error" role="alert">
          <div>{problem.detail ?? problem.title}
            {problem.status === 422 && problem.errors && (
              <details>
                <summary>Fehlende Angaben anzeigen ({problem.errors.length})</summary>
                <ul>{problem.errors.map(({ field, message }) => <li key={field}>Mitglied {field} – {message}</li>)}</ul>
              </details>
            )}
          </div>
        </div>
      )}
      {census.error && <div className="alert alert-error" role="alert">{census.error instanceof ApiError ? [census.error.problem.title, census.error.problem.detail].filter(Boolean).join(' ') : 'Nicht verfügbar.'}</div>}
      {census.data && (
        <div className="table-wrap">
          <SortTable className="table census" aria-label={`Bestandserhebung ${year}`}>
            <thead>
              <tr>
                <SortHead column="name">Bereich</SortHead>
                {census.data.brackets.map((b) => <SortHead column={b} key={b} className="num">{b}</SortHead>)}
                <SortHead column="noBirthDate" className="num"><abbr title="ohne Geburtsdatum">o. Geb.</abbr></SortHead>
                <SortHead column="total" className="num">gesamt</SortHead>
              </tr>
            </thead>
            <tbody>
              <SortedRows rows={census.data.rows} fixed={r => r.groupId === null} by={{
                name: r => r.name,
                ...Object.fromEntries(census.data.brackets.map(b => [b, (r: Row) => Object.values(r.counts[b]!).reduce((sum, count) => sum + count, 0)])),
                noBirthDate: r => r.noBirthDate,
                total: r => r.total,
              }}>{(r) => (
                <tr key={r.groupId ?? 'all'} data-total={r.groupId === null || undefined}>
                  <th scope="row">{r.name}</th>
                  {census.data.brackets.map((b) => {
                    const c = r.counts[b]!;
                    const sum = c.female + c.male + c.diverse + c.unknown;
                    return (
                      <td key={b} className="num">
                        {sum}
                        {sum > 0 && <span className="meta census-split">{(Object.keys(SHORT) as Gender[]).filter((g) => c[g]).map((g) => `${c[g]} ${SHORT[g]}`).join(' · ')}</span>}
                      </td>
                    );
                  })}
                  <td className="num">{r.noBirthDate}</td>
                  <td className="num"><strong>{r.total}</strong></td>
                </tr>
              )}</SortedRows>
            </tbody>
          </SortTable>
        </div>
      )}
      {census.data && census.data.rows[0]!.noBirthDate > 0 && <p className="meta" style={{ marginTop: 'var(--s-3)' }}>Für Mitglieder ohne Geburtsdatum fehlt die Altersgruppe. Trag es im Mitglied nach, sonst zählen sie in der Meldung nicht richtig.</p>}
    </div>
  );
}

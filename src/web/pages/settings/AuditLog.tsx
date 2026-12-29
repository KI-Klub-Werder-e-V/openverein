import { LoadMore } from '../../components/ListActions.tsx';
import { PageHead } from '../../components/PageHead.tsx';
import { LoadingRows, SortTable, SortHead, useTableSort } from '../../components/SortTable.tsx';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ACTION_LABEL } from '../../../shared/access.ts';
import { api } from '../../lib/api.ts';
import { useTitle } from '../../lib/useTitle.ts';

interface Ev { id: number; at: string; actor: string; action: string; entityType: string; entityId: string | null; diff: unknown }

const FILTERS = [
  { value: '', label: 'Alles' },
  { value: 'member', label: 'Mitglieder' },
  { value: 'group', label: 'Gruppen' },
  { value: 'auth', label: 'Anmeldungen' },
  { value: 'user', label: 'Zugänge' },
  { value: 'role', label: 'Rollen' },
  { value: 'api_token', label: 'API-Schlüssel' },
];

function describe(diff: unknown) {
  if (!diff || typeof diff !== 'object') return '';
  return Object.entries(diff as Record<string, unknown>)
    .filter(([, v]) => Array.isArray(v) && v.length === 2 && typeof v[1] !== 'object')
    .map(([k, v]) => `${k}: ${(v as unknown[])[0] ?? '–'} → ${(v as unknown[])[1] ?? '–'}`)
    .join(' · ');
}

export function AuditLog() {
  useTitle('Protokoll');
  const [action, setAction] = useState('');
  const sorting = useTableSort();
  const q = useInfiniteQuery({
    queryKey: ['audit', action, sorting.query],
    queryFn: ({ pageParam }) => api<{ items: Ev[]; nextCursor: number | null }>(`/audit-events?limit=50${sorting.query}${action ? `&action=${action}` : ''}${pageParam ? `&cursor=${pageParam}` : ''}`),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <>
      <PageHead level={2} title="Protokoll"
        intro="Wer hat wann was geändert. Einträge lassen sich nicht ändern oder löschen."
        actions={<select className="select" aria-label="Bereich" value={action} onChange={(e) => setAction(e.target.value)}>
          {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>}
      />
      <div className="table-wrap">
        <SortTable controller={sorting} className="table" aria-label="Protokoll">
          <thead><tr><SortHead column="at">Zeit</SortHead><SortHead column="actor">Wer</SortHead><SortHead column="action">Was</SortHead><th scope="col" className="hide-sm">Details</th></tr></thead>
          <tbody>
            {q.isPending && <LoadingRows columns={4} />}
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="num" style={{ whiteSpace: 'nowrap' }}>{new Date(e.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{e.actor}</td>
                <td>{ACTION_LABEL[e.action] ?? e.action}</td>
                <td className="hide-sm muted" style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{describe(e.diff)}</td>
              </tr>
            ))}
          </tbody>
        </SortTable>
      </div>
      <LoadMore query={q} label={sorting.order ? 'Weitere laden' : 'Ältere laden'} />
    </>
  );
}

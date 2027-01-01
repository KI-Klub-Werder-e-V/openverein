import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { displayName, type MemberListItem } from '../../shared/members.ts';
import { api } from '../lib/api.ts';
import { todayLocal } from '../lib/hooks.ts';
import { StatusBadge } from './StatusBadge.tsx';

type Member = Pick<MemberListItem, 'id' | 'status' | 'kind' | 'firstName' | 'lastName' | 'companyName'>;

export function MembersAt({ resource, id }: { resource: 'groups' | 'fee-plans'; id: string }) {
  const [at, setAt] = useState(todayLocal);
  const members = useQuery({
    queryKey: [resource, id, 'members', at],
    queryFn: () => api<Member[]>(`/${resource}/${id}/members?at=${at}`),
  });
  const count = members.data?.length;

  return (
    <section className="sheet-section" aria-labelledby="members-at">
      <h3 id="members-at">Mitglieder am</h3>
      <input type="date" className="input" style={{ width: 'auto', marginBottom: 'var(--s-3)' }} aria-label="Stichtag" value={at} onChange={(e) => e.target.value && setAt(e.target.value)} />
      <p className="muted" role="status">
        {members.isPending ? 'Mitglieder werden geladen …' : members.isError ? 'Die Mitglieder konnten nicht geladen werden.' :
          count === 1 ? '1 Mitglied' : `${count} Mitglieder`}
      </p>
      {count === 0 && <p className="muted">{resource === 'groups' ? 'An diesem Tag war niemand in der Gruppe.' : 'An diesem Tag ist niemand diesem Beitrag zugeordnet.'}</p>}
      <ul className="timeline">
        {members.data?.map((m) => (
          <li key={m.id} style={{ gridTemplateColumns: '1fr auto' }}>
            <Link to={`/mitglieder/${m.id}`}>{displayName(m)}</Link>
            <StatusBadge status={m.status} />
          </li>
        ))}
      </ul>
    </section>
  );
}
